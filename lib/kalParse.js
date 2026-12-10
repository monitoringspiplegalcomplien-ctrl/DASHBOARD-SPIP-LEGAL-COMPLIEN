// Membaca teks sertifikat kalibrasi (hasil teks PDF atau OCR) menjadi data kalibrasi alat.
// Aman dijalankan di browser dan server. Hasil OCR bisa keliru, jadi semua kolom tetap bisa diedit sebelum disimpan.

const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const ALIAS = { mei: 'may', agu: 'aug', agt: 'aug', ags: 'aug', okt: 'oct', des: 'dec', nop: 'nov', pebruari: 'feb', januari: 'jan', februari: 'feb', maret: 'mar', april: 'apr', juni: 'jun', juli: 'jul', agustus: 'aug', september: 'sep', oktober: 'oct', november: 'nov', desember: 'dec' };

function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j += 1) d[0][j] = j;
  for (let i = 1; i <= a.length; i += 1) for (let j = 1; j <= b.length; j += 1) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

// Nama bulan (juga yang salah baca OCR, mis. "0ct", "0ci", "Apr1") menjadi nomor bulan 1-12, atau 0.
function monthNo(tok) {
  let t = String(tok || '').toLowerCase().replace(/0/g, 'o').replace(/[1|!]/g, 'l').replace(/5/g, 's').replace(/[^a-z]/g, '');
  if (!t) return 0;
  if (ALIAS[t]) t = ALIAS[t];
  if (t.length > 3 && !ALIAS[t]) t = t.slice(0, 3);
  let best = 0; let bd = 9;
  MON.forEach((m, i) => { const d = lev(t.slice(0, 3), m); if (d < bd) { bd = d; best = i + 1; } });
  return bd <= 1 ? best : 0;
}

const pad = (n) => String(n).padStart(2, '0');
const okDate = (y, m, d) => y >= 2000 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= new Date(Date.UTC(y, m, 0)).getUTCDate();
const fixYear = (y) => (y < 100 ? 2000 + y : y);

// Semua tanggal dalam satu potong teks: "14-Apr-26", "14 April 2026", "26/07/2023", "2026-04-14".
export function findDates(text) {
  const out = [];
  const s = String(text || '');
  const add = (idx, y, m, d) => { if (okDate(y, m, d)) out.push({ idx, iso: `${y}-${pad(m)}-${pad(d)}` }); };
  let r = /(\d{1,2})\s*[-./ ]\s*([A-Za-z0-9]{3,9})\s*[-./ ]\s*(\d{4}|\d{2})(?!\d)/g;
  let m;
  while ((m = r.exec(s))) {
    const mon = /^\d+$/.test(m[2]) ? 0 : monthNo(m[2]);
    if (mon) add(m.index, fixYear(+m[3]), mon, +m[1]);
  }
  r = /(\d{1,2})\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*(\d{4})(?!\d{2})/g;
  while ((m = r.exec(s))) add(m.index, +m[3], +m[2], +m[1]);
  r = /(\d{4})-(\d{2})-(\d{2})/g;
  while ((m = r.exec(s))) add(m.index, +m[1], +m[2], +m[3]);
  const seen = new Set();
  return out.sort((a, b) => a.idx - b.idx).filter((x) => (seen.has(x.idx) ? false : seen.add(x.idx)));
}

const clean1 = (v) => String(v || '').replace(/\s+/g, ' ').replace(/^[\s:;.,_|-]+|[\s:;|_]+$/g, '').trim();

// Nilai setelah label pada baris yang sama; berhenti sebelum label kolom kanan.
function afterLabel(text, labelRe, stop) {
  const re = new RegExp(`(?:^|\\n)[^\\n]*?(?:${labelRe.source})[ \\t]*[:;]?[ \\t]*([^\\n]*)`, 'i');
  const m = text.match(re);
  if (!m) return '';
  let v = m[1];
  if (stop) { const k = v.search(stop); if (k > 0) v = v.slice(0, k); }
  return clean1(v);
}

const KAL_LBL = /(?:t[gq9l][li1]?\.?\s*kalibrasi|tanggal\s*kalibrasi|calibration\s*date|date\s*of\s*calibration|tgl\.?\s*kal\w*)/i;
const NEXT_LBL = /(?:sch\w*\s*calibration|next\s*cal\w*|next\s*due|jadwal\s*kalibrasi|kalibrasi\s*berikut\w*|due\s*date|valid\s*(?:until|to|thru)|berlaku\s*(?:s\.?d\.?|sampai)|expired?|kadaluarsa|kedaluwarsa|jatuh\s*tempo|re-?calibration\s*date)/i;

// Hasil: { nama_alat, merk, no_seri, no_sertifikat, lembaga, tgl, berlaku, catatan[] }
export function parseKalText(raw, filename = '') {
  const text = String(raw || '').replace(/\r/g, '').replace(/[ \t]+/g, ' ');
  const lines = text.split('\n');
  const out = { nama_alat: '', merk: '', no_seri: '', no_sertifikat: '', lembaga: '', tgl: '', berlaku: '', catatan: [] };
  const britool = /britool/i.test(text) && /declaration|conformance|conformity|conformit/i.test(text);

  // Tanggal kalibrasi: ambil yang terbaru di antara baris berlabel (kolom kanan sertifikat PAMA memuat tanggal kalibrasi alat standar yang lebih lama).
  const kd = [];
  lines.forEach((l) => { if (KAL_LBL.test(l)) findDates(l).forEach((d) => kd.push(d.iso)); });
  // Deklarasi pabrikan: "Date of issue".
  if (!kd.length) lines.forEach((l) => { if (/date\s*of\s*issue|tanggal\s*terbit|tgl\.?\s*terbit|date\s*d'?\s*etalonnage/i.test(l)) findDates(l).forEach((d) => kd.push(d.iso)); });
  if (kd.length) out.tgl = kd.sort().pop();

  // Berlaku sampai / jadwal kalibrasi berikutnya
  const nd = [];
  lines.forEach((l, i) => {
    if (!NEXT_LBL.test(l)) return;
    const f = findDates(l);
    if (f.length) f.forEach((d) => nd.push(d.iso));
    else if (lines[i + 1]) findDates(lines[i + 1]).slice(0, 1).forEach((d) => nd.push(d.iso));
  });
  if (nd.length) out.berlaku = nd.sort().pop();
  if (out.tgl && out.berlaku && out.berlaku <= out.tgl) out.berlaku = '';

  // Identitas alat
  const stopCol = /\s+(?:standard|code\s*no|pabrik|model|kapasitas|sertifikat|resolusi|satuan|jobsite|brand|serial)\b/i;
  out.nama_alat = afterLabel(text, /nama\s*alat|instrument\s*name|description|designation/i, stopCol).replace(/^type\s*\w+\s*:\s*/i, '');
  out.merk = afterLabel(text, /pabrik\s*\/?\s*merk|manufacturer|brand/i, stopCol) || (britool ? 'BRITOOL' : '');
  out.merk = out.merk.replace(/[^\w .&-]/g, '').replace(/[ .-]+$/, '').trim();
  if (/britool/i.test(text) && out.merk.replace(/[^A-Za-z]/g, '').length < 5) out.merk = 'BRITOOL';
  out.no_seri = afterLabel(text, /model\s*\/?\s*s\.?n\.?|serial\s*n\w*|no\.?\s*seri/i, /\s+(?:model|kapasitas|standard|code|room|nr\b|s[ée]rie)/i).replace(/[^\w ./#-]/g, '').trim();
  const fnSn = String(filename || '').match(/(?:^|[^A-Za-z0-9])([A-Z]\d{6})(?![A-Za-z0-9])/i);
  if (!out.no_seri && fnSn) out.no_seri = fnSn[1].toUpperCase();
  if (britool) {
    const sn = text.match(/serial\s*numb\w*\s*[:;]?\s*[^\wA-Z]?([A-Z]?\d{5,9})/i);
    if (sn) out.no_seri = sn[1].toUpperCase();
  }

  // Nomor sertifikat
  let no = '';
  const nm = text.match(/(?:certificate|sertifikat)[^\n]*\n?[^\n]*?\bno\.?\s*[:;]\s*([A-Z0-9][^\n]{4,40})/i) || text.match(/\bno\s*[:;]\s*(PAMA[^\n]{3,30})/i);
  if (nm) no = nm[1];
  if (!no && britool) { const g = text.match(/N\W{0,2}\s*(G\d{8,})/); if (g) no = g[1]; }
  if (!no) { const t = text.match(/PAMA\w{5,25}/); if (t) no = t[0]; }
  no = clean1(no).replace(/(PAMA)J/i, '$1/').replace(/\bJASMI/i, '/ASMI').replace(/\s+/g, '');
  out.no_sertifikat = no.slice(0, 60);

  // Lembaga
  if (britool) out.lembaga = 'Britool (deklarasi pabrikan)';
  else if (/[PH]AMA(?![a-z])/.test(text)) out.lembaga = 'PAMA';

  // Kode alat dari nama file (mis. TX1000, HH1388)
  const fn = String(filename || '').replace(/\.[^.]+$/, '');
  const codes = fn.split(/[^A-Za-z0-9]+/).filter((c) => /^[A-Za-z]{1,4}\d{3,5}$/.test(c));
  out.kode = codes.length ? codes[codes.length - 1].toUpperCase() : '';

  if (!out.tgl) out.catatan.push('tanggal kalibrasi tidak terbaca');
  if (!out.berlaku) out.catatan.push(britool ? 'sertifikat pabrikan tidak mencantumkan tanggal kadaluarsa' : 'tanggal kadaluarsa tidak terbaca');
  return out;
}

// Bulan antara dua tanggal ISO (dibulatkan), untuk menebak jenis alat dari interval.
export function bulanAntara(a, b) {
  if (!a || !b) return 0;
  const [y1, m1, d1] = a.split('-').map(Number); const [y2, m2, d2] = b.split('-').map(Number);
  return (y2 - y1) * 12 + (m2 - m1) + ((d2 - d1) >= 15 ? 1 : (d2 - d1) <= -15 ? -1 : 0);
}

// Tebak jenis alat dari nama alat dan interval.
export function tebakJenis(nama, tgl, berlaku) {
  const s = String(nama || '').toLowerCase();
  const n = bulanAntara(tgl, berlaku);
  if (/tor[qg]ue|torsi|torq/.test(s)) {
    if (/master|analy[sz]er/.test(s)) return 'master-torque';
    return n && n <= 4 ? 'torque-kritis' : n >= 10 ? 'torque-normal' : 'torque-rutin';
  }
  if (/master|analy[sz]er/.test(s)) return 'master-torque';
  if (/tyre|tire|inflator|gauge|pressure/.test(s)) return 'tyre-gauge';
  return '';
}

const digits = (s) => String(s || '').replace(/\D/g, '');
const alnum = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

// Cocokkan hasil baca dengan alat terdaftar: kode di nama file / teks, lalu nomor seri. alat: [{id, kode, no_seri}]
export function cocokAlat(p, alat, filename = '', rawText = '') {
  const fn = alnum(filename); const tx = alnum(rawText);
  const byKode = alat.find((a) => alnum(a.kode).length >= 4 && (fn.includes(alnum(a.kode)) || tx.includes(alnum(a.kode))));
  if (byKode) return byKode;
  const sn = alnum(p.no_seri);
  if (sn.length >= 5) {
    const hit = alat.find((a) => {
      const s2 = alnum(a.no_seri);
      if (s2.length < 5) return false;
      if (s2 === sn) return true;
      const d1 = digits(sn); const d2 = digits(s2);
      return d1.length >= 5 && d2.length >= 5 && d1.slice(-5) === d2.slice(-5) && (sn.endsWith(s2) || s2.endsWith(sn) || d1 === d2 || d1.endsWith(d2) || d2.endsWith(d1));
    });
    if (hit) return hit;
  }
  return null;
}

// Dua pembacaan sertifikat milik alat yang sama bila nomor serinya sama (toleran salah baca awalan huruf).
export function samaSeri(a, b) {
  const x = alnum(a); const y = alnum(b);
  if (x.length < 5 || y.length < 5) return false;
  if (x === y) return true;
  const d1 = digits(x); const d2 = digits(y);
  return d1.length >= 5 && d2.length >= 5 && d1.slice(-5) === d2.slice(-5);
}
