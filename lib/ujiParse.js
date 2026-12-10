// Membaca isi teks satu halaman sertifikat uji riksa (suket Disnakertrans atau sertifikat PJK3) menjadi satu baris data.
// Hanya untuk PDF yang berisi teks. PDF hasil scan (gambar) tidak punya teks, jadi diisi manual dengan bantuan tampilan PDF.
const MONTHS = { januari: 1, january: 1, jan: 1, februari: 2, february: 2, feb: 2, maret: 3, march: 3, mar: 3, april: 4, apr: 4, mei: 5, may: 5, juni: 6, june: 6, jun: 6, juli: 7, july: 7, jul: 7, agustus: 8, august: 8, agu: 8, aug: 8, september: 9, sep: 9, sept: 9, oktober: 10, october: 10, okt: 10, oct: 10, november: 11, nopember: 11, nov: 11, desember: 12, december: 12, des: 12, dec: 12 };
const pad = (n) => String(n).padStart(2, '0');

export function parseDateId(s) {
  const t = String(s || '').trim();
  let m = t.match(/(\d{1,3})[\s.,\-/]*([A-Za-z]{3,10})[\s.\-/,]*(\d{4})/);
  if (m) {
    const mo = MONTHS[m[2].toLowerCase()];
    let d = +m[1];
    if (d > 31 && m[1].length === 3) d = +m[1].slice(1); // hasil OCR: titik dua terbaca "1" di depan tanggal
    if (mo && d >= 1 && d <= 31) return `${m[3]}-${pad(mo)}-${pad(d)}`;
  }
  m = t.match(/(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})/);
  if (m) return `${m[3]}-${pad(+m[2])}-${pad(+m[1])}`;
  return '';
}

// Pemisah ':' yang kadang terbaca OCR sebagai ';', '»', atau '1'.
const S = '(?:[ \\t]*[:;»][ \\t]*|[ \\t]+1[ \\t]+|[ \\t]+)';
const grab = (text, re) => {
  const m = text.match(re);
  return m ? m[1].replace(/\s+/g, ' ').replace(/^[\d]?\s*[:;|»]\s*/, '').replace(/[\s£€|~_«»]+$/g, '').trim() : '';
};
const DATE = '(\\d{1,3}[ \\t.,\\-/]+[A-Za-z]{3,10}[ \\t.\\-/,]+\\d{4}|\\d{1,2}[/.\\-]\\d{1,2}[/.\\-]\\d{4})';

export function parseCertText(raw) {
  const text = String(raw || '').replace(/ /g, ' ');
  const re = (src) => new RegExp(src, 'i');
  const berlaku = parseDateId(grab(text, re(`(?:Berlaku[ \\t]+samp\\w*|Tanggal[ \\t]+Pemeriksaan[ \\t]+Berikutnya|Pemeriksaan[ \\t]+Berikutnya)${S}[.,;:\\s]*${DATE}`)));
  if (!berlaku) return null;

  let uji = parseDateId(grab(text, re(`Tanggal[ \\t]+Pemeriksaan${S}${DATE}`)));
  if (!uji) uji = parseDateId(grab(text, re(`pada[ \\t\\n]+tanggal[ \\t]+${DATE}`)));

  const seriLine = grab(text, re(`No\\.?[ \\t]*Seri[ \\t]*\\/[ \\t]*No\\.?[ \\t]*(?:Unit|Item)${S}([^\\n]+)`));
  let no_seri = '';
  let kode_unit = '';
  const ocrKode = seriLine && seriLine.replace(/\s+/g, ' ').match(/^(.*?)[\/I|]?\s*([A-Z]{1,4}\s*-\s*[0-9BOIlS]{1,4})\s*$/);
  if (ocrKode && ocrKode[1].replace(/[^A-Za-z0-9]/g, '').length <= 3) {
    // hasil OCR: "-/ST-03" terbaca "1 -IST-10" atau "1-1 ST- 14": kode unit saja, no seri kosong
    kode_unit = ocrKode[2].replace(/\s+/g, '').replace(/-([0-9BOIlS]+)$/, (_, n) => `-${n.replace(/B/g, '8').replace(/O/g, '0').replace(/[Il]/g, '1').replace(/S/g, '5')}`);
  } else if (seriLine) {
    const parts = seriLine.split('/').map((x) => x.trim());
    no_seri = parts[0] && parts[0] !== '-' ? parts[0] : '';
    kode_unit = (parts.slice(1).join('/') || '').replace(/\s+/g, '');
    if (kode_unit === '-') kode_unit = '';
    if (!parts[1] && no_seri && /^[A-Za-z]{1,4}[\s-]?\d{1,4}$/.test(no_seri)) { kode_unit = no_seri.replace(/\s+/g, ''); no_seri = ''; } // hanya satu isian, bentuk kode unit (mis. JK-51)
  } else {
    no_seri = grab(text, re(`No\\.?[ \\t]*Seri${S}([^\\n]+)`));
  }

  const pemeriksaanRaw = grab(text, re(`Jenis[ \\t]+Pemeriksaan${S}([^\\n]+)`)) || (/BERKALA/.test(text) ? 'Berkala' : '');
  const jp = /re-?\s?sertifikasi/i.test(pemeriksaanRaw) ? 'Re-sertifikasi' : /pertama/i.test(pemeriksaanRaw) ? 'Pertama' : /berkala/i.test(pemeriksaanRaw) ? 'Berkala' : '';

  const pjk3 = grab(text, /\(PJK3\)[ \t]+(PT\.?[ \t]+[A-Za-z][A-Za-z ]+?)(?:,|[ \t]+pada|[ \t]+terhadap|\n)/i)
    || grab(text, /(PT\.?[ \t]+(?:Ghani|Ghany)[ \t]+Riksa[ \t]+Darma[ \t]+Technology)/i);
  const dinas = /DINAS[ \t]+TENAGA[ \t]+KERJA/i.test(text) ? 'Disnakertrans' : '';
  const penerbit = [dinas, pjk3 && (dinas ? `PJK3 ${pjk3}` : pjk3)].filter(Boolean).join(' / ');

  return {
    kode_unit,
    jenis_alat: grab(text, re(`Jenis[ \\t]+(?:Alat|objek[ \\t]+K3)${S}([^\\n]+)`)),
    merk_type: grab(text, re(`Merk[ \\t]*\\/?[ \\t]*(?:Type|Model)?${S}([^\\n]+)`)) || grab(text, re(`Merek[ \\t]*\\/[ \\t]*Type${S}([^\\n]+)`)),
    no_seri,
    kapasitas: grab(text, re(`Kapasitas[^:;\\n]*?(?:[:;]|[ \\t]1)[ \\t]*([^\\n]+)`)),
    lokasi: grab(text, re(`Lokasi(?:[ \\t]+Unit)?${S}([^\\n]+)`)),
    no_surat: grab(text, re(`No\\.?[ \\t]*(?:Sertifikat|Ket\\.?)[ \\t]*:?[ \\t]*([^\\n]+)`)),
    jenis_pemeriksaan: jp,
    tanggal_uji: uji,
    berlaku_sampai: berlaku,
    penerbit,
    catatan: '',
  };
}
