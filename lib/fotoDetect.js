// Ambil pas foto pemegang dari file sertifikat / kartu SIO (gambar atau PDF) langsung di browser.
// Cara kerja: cari area warna kulit berukuran wajah yang tepat di bawah area gelap (rambut), lalu potong kotak 3:4 di sekitarnya.
import { getPdfjs } from './pdfRead';

function erode(m, w, h) {
  const o = new Uint8Array(m.length);
  for (let y = 1; y < h - 1; y += 1) for (let x = 1; x < w - 1; x += 1) {
    const i = y * w + x;
    if (m[i] && m[i - 1] && m[i + 1] && m[i - w] && m[i + w]) o[i] = 1;
  }
  return o;
}
function dilate(m, w, h) {
  const o = new Uint8Array(m.length);
  for (let y = 1; y < h - 1; y += 1) for (let x = 1; x < w - 1; x += 1) {
    const i = y * w + x;
    if (m[i] || m[i - 1] || m[i + 1] || m[i - w] || m[i + w]) o[i] = 1;
  }
  return o;
}

// canvas -> {x, y, w, h} (koordinat canvas) atau null
export function detectFoto(canvas) {
  const W = canvas.width; const H = canvas.height;
  if (W < 80 || H < 80) return null;
  const sc = Math.min(1, 480 / Math.max(W, H));
  const w = Math.max(1, Math.round(W * sc)); const h = Math.max(1, Math.round(H * sc));
  const s = document.createElement('canvas');
  s.width = w; s.height = h;
  s.getContext('2d').drawImage(canvas, 0, 0, w, h);
  const px = s.getContext('2d').getImageData(0, 0, w, h).data;
  s.width = 0;
  const Y = new Float32Array(w * h);
  let m = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i += 1) {
    const r = px[i * 4]; const g = px[i * 4 + 1]; const b = px[i * 4 + 2];
    const y = 0.299 * r + 0.587 * g + 0.114 * b;
    const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
    const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
    Y[i] = y;
    if (cb >= 77 && cb <= 127 && cr >= 133 && cr <= 173 && y > 45 && r > g && r > b && r - g > 12 && r > 90) m[i] = 1;
  }
  m = dilate(erode(m, w, h), w, h);
  m = erode(dilate(dilate(m, w, h), w, h), w, h);
  m = erode(m, w, h); m = dilate(m, w, h);
  const seen = new Uint8Array(w * h);
  let best = null;
  const stack = [];
  for (let st = 0; st < w * h; st += 1) {
    if (!m[st] || seen[st]) continue;
    let area = 0; let x0 = w; let y0 = h; let x1 = 0; let y1 = 0;
    stack.push(st); seen[st] = 1;
    while (stack.length) {
      const i = stack.pop();
      const x = i % w; const y = (i - x) / w;
      area += 1;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x > 0 && m[i - 1] && !seen[i - 1]) { seen[i - 1] = 1; stack.push(i - 1); }
      if (x < w - 1 && m[i + 1] && !seen[i + 1]) { seen[i + 1] = 1; stack.push(i + 1); }
      if (y > 0 && m[i - w] && !seen[i - w]) { seen[i - w] = 1; stack.push(i - w); }
      if (y < h - 1 && m[i + w] && !seen[i + w]) { seen[i + w] = 1; stack.push(i + w); }
    }
    const bw = x1 - x0 + 1; const bh = y1 - y0 + 1;
    if (area < 0.0035 * w * h || area > 0.25 * w * h) continue;
    const ar = bw / bh; const fill = area / (bw * bh);
    if (!(ar >= 0.4 && ar <= 1.3 && fill > 0.45)) continue;
    // rambut: bagian gelap tepat di atas wajah (menyaring hologram, kertas, dan area kulit palsu)
    const ya = Math.max(0, Math.floor(y0 - 0.55 * bw)); const yb = Math.floor(y0 + 0.12 * bh);
    let dark = 0; let tot = 0;
    for (let y = ya; y < yb; y += 1) for (let x = x0; x <= x1; x += 1) { tot += 1; if (Y[y * w + x] < 75) dark += 1; }
    if (!tot || dark / tot < 0.12) continue;
    if (!best || area > best.area) best = { area, x0, y0, bw, bh };
  }
  if (!best) return null;
  const fx = best.x0 / sc; const fy = best.y0 / sc; const fw = best.bw / sc;
  const pw0 = fw * 2.2; const ph0 = (pw0 * 4) / 3;
  const x = Math.max(0, fx + fw / 2 - pw0 / 2); const y = Math.max(0, fy - 0.6 * fw);
  return { x: Math.round(x), y: Math.round(y), w: Math.round(Math.min(pw0, W - x)), h: Math.round(Math.min(ph0, H - y)) };
}

function cropBlob(canvas, r) {
  const out = document.createElement('canvas');
  const k = Math.min(1, 360 / r.w);
  out.width = Math.max(1, Math.round(r.w * k)); out.height = Math.max(1, Math.round(r.h * k));
  out.getContext('2d').drawImage(canvas, r.x, r.y, r.w, r.h, 0, 0, out.width, out.height);
  return new Promise((res) => out.toBlob((b) => { out.width = 0; res(b); }, 'image/jpeg', 0.88));
}

// file (gambar atau PDF) -> Blob JPEG pas foto, atau null bila tidak ada foto
export async function findFoto(file) {
  try {
    if (/^image\//.test(file.type) || /\.(jpe?g|png)$/i.test(file.name)) {
      const url = URL.createObjectURL(file);
      const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
      const c = document.createElement('canvas');
      const k = Math.min(1, 1800 / Math.max(img.naturalWidth, img.naturalHeight));
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      const r = detectFoto(c);
      const b = r ? await cropBlob(c, r) : null;
      c.width = 0;
      return b;
    }
    const pdfjs = await getPdfjs();
    const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
    for (let i = 1; i <= Math.min(doc.numPages, 4); i += 1) {
      const page = await doc.getPage(i);
      const v0 = page.getViewport({ scale: 1 });
      const vp = page.getViewport({ scale: Math.min(2.5, 1500 / Math.max(v0.width, v0.height)) });
      const c = document.createElement('canvas');
      c.width = Math.round(vp.width); c.height = Math.round(vp.height);
      await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
      const r = detectFoto(c);
      const b = r ? await cropBlob(c, r) : null;
      c.width = 0;
      if (b) return b;
    }
  } catch {
    return null;
  }
  return null;
}
