// Pembaca PDF dan gambar di browser: teks PDF (pdf.js) dan OCR (tesseract.js) untuk hasil scan atau foto sertifikat.
let pdfjsPromise;
export function getPdfjs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import(/* webpackIgnore: true */ '/vendor/pdf.min.mjs').then((m) => {
      m.GlobalWorkerOptions.workerSrc = '/vendor/pdf.worker.min.mjs';
      return m;
    });
  }
  return pdfjsPromise;
}

export async function pageTexts(file) {
  const pdfjs = await getPdfjs();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const out = [];
  for (let i = 1; i <= doc.numPages; i += 1) {
    const page = await doc.getPage(i);
    const tc = await page.getTextContent();
    // Baris dipisah dari penanda akhir baris PDF ATAU perubahan posisi vertikal (PDF hasil cetak browser tidak selalu memberi penanda).
    let t = '';
    let lastY = null;
    tc.items.forEach((it) => {
      const y = it.transform ? it.transform[5] : null;
      if (lastY !== null && y !== null && Math.abs(y - lastY) > 2 && !t.endsWith('\n')) t += '\n';
      t += it.str + (it.hasEOL ? '\n' : ' ');
      if (y !== null && it.str.trim()) lastY = y;
    });
    out.push(t);
  }
  return out;
}

let tessPromise;
function loadTesseract() {
  if (typeof window !== 'undefined' && window.Tesseract) return Promise.resolve(window.Tesseract);
  if (!tessPromise) {
    tessPromise = new Promise((res, rej) => {
      const el = document.createElement('script');
      el.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
      el.onload = () => res(window.Tesseract);
      el.onerror = () => { tessPromise = null; rej(new Error('ocr-load')); };
      document.head.appendChild(el);
    });
  }
  return tessPromise;
}

async function recognize(worker, canvas, accept, noCrop = false) {
  const sharp = document.createElement('canvas');
  sharp.width = canvas.width;
  sharp.height = canvas.height;
  const sc = sharp.getContext('2d');
  sc.filter = 'grayscale(1) contrast(1.35)';
  sc.drawImage(canvas, 0, 0);
  let res = await worker.recognize(sharp);
  let text = (res && res.data && res.data.text) || '';
  // Sertifikat BNSP punya pita watermark "BNSP" berulang di tepi kiri yang merusak hasil OCR. Bila terdeteksi, baca ulang tanpa pita itu.
  const wm = (t) => (String(t).match(/BNSP/gi) || []).length;
  // Mutu OCR: jumlah baris yang berisi kata utuh. Hasil acak akibat watermark hampir tidak punya baris seperti itu.
  const clean = (t) => String(t).split('\n').filter((l) => {
    const x = l.trim();
    if (x.length < 12) return false;
    const toks = x.match(/[A-Za-z]{3,}/g) || [];
    return toks.length >= 3 && toks.join('').length / x.length > 0.75;
  }).length;
  const watermark = wm(text) >= 6;
  if (!noCrop && (watermark || (sharp.width < sharp.height * 1.2 && clean(text) < 6))) {
    const crop = document.createElement('canvas');
    const x0 = Math.floor(sharp.width * 0.2);
    crop.width = Math.floor(sharp.width * 0.74);
    crop.height = sharp.height;
    crop.getContext('2d').drawImage(sharp, x0, 0, crop.width, crop.height, 0, 0, crop.width, crop.height);
    const r2 = await worker.recognize(crop);
    const t2 = (r2 && r2.data && r2.data.text) || '';
    crop.width = 0;
    if (watermark ? wm(t2) < wm(text) : clean(t2) > clean(text)) text = t2;
  }
  if (accept && !accept(text)) {
    await worker.setParameters({ tessedit_pageseg_mode: '4' });
    res = await worker.recognize(sharp);
    const t2 = (res && res.data && res.data.text) || '';
    if (accept(t2)) text = t2;
    await worker.setParameters({ tessedit_pageseg_mode: '6' });
  }
  sharp.width = 0;
  return text;
}

// OCR halaman PDF tertentu. Mengembalikan {nomorHalaman: teks}.
export async function ocrPages(file, pages, onProgress, accept, noCrop = false) {
  const pdfjs = await getPdfjs();
  const T = await loadTesseract();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const worker = await T.createWorker('ind');
  await worker.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' });
  const out = {};
  try {
    for (let k = 0; k < pages.length; k += 1) {
      onProgress(k + 1, pages.length);
      const page = await doc.getPage(pages[k]);
      const vp = page.getViewport({ scale: 3 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(vp.width);
      canvas.height = Math.floor(vp.height);
      await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
      out[pages[k]] = await recognize(worker, canvas, accept, noCrop);
      canvas.width = 0;
    }
  } finally {
    await worker.terminate();
  }
  return out;
}

// OCR satu gambar (JPG / PNG), mis. foto kartu SIO atau sertifikat.
export async function ocrImage(file, accept, noCrop = false) {
  const T = await loadTesseract();
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('img')); i.src = url; });
    const scale = Math.min(3, Math.max(1, 2600 / Math.max(img.width, img.height)));
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(img.width * scale);
    canvas.height = Math.floor(img.height * scale);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    const worker = await T.createWorker('ind');
    try {
      await worker.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' });
      return await recognize(worker, canvas, accept, noCrop);
    } finally {
      await worker.terminate();
    }
  } finally {
    URL.revokeObjectURL(url);
  }
}
