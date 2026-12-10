// Baca file sertifikat kalibrasi (PDF atau foto) di browser: teks PDF bila ada, bila tidak OCR. Mengembalikan teks gabungan halaman 1-2.
import { ocrImage, ocrPages, pageTexts } from './pdfRead';
import { parseKalText } from './kalParse';

const isImg = (f) => /^image\//.test(f.type) || /\.(jpe?g|png)$/i.test(f.name);

export async function readKalFile(file, onProgress = () => {}) {
  let text = '';
  if (isImg(file)) {
    onProgress('OCR…');
    text = await ocrImage(file, null, true);
  } else {
    const texts = (await pageTexts(file)).slice(0, 2);
    const scan = texts.map((t, i) => (t.replace(/\s+/g, '').length < 40 ? i + 1 : 0)).filter(Boolean);
    let ocr = {};
    if (scan.length) ocr = await ocrPages(file, scan, (k, n) => onProgress(`OCR halaman ${k} dari ${n}…`), null, true);
    text = texts.map((t, i) => (scan.includes(i + 1) ? ocr[i + 1] || '' : t)).join('\n');
  }
  const p = parseKalText(text, file.name);
  return { text, parsed: p };
}
