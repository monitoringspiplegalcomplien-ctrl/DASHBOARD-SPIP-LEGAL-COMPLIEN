// Membaca teks sertifikat keahlian (hasil teks PDF atau OCR) menjadi satu baris data.
// Format sertifikat berbeda-beda (kartu SIO, sertifikat BNSP/LSP, sertifikat pelatihan), jadi hasilnya selalu perlu diperiksa di pratinjau.
import { parseDateId } from './ujiParse';
import { SERT_BY_KEY, addYears, matchSertJenis } from './sertShared';

const D = '(\\d{1,2}[ \\t.,\\-/]*[A-Za-z]{3,10}[ \\t.\\-/,]*\\d{4}|\\d{1,2}[/.\\-]\\d{1,2}[/.\\-]\\d{4}|\\d{4}-\\d{2}-\\d{2})';
const SEP = '[ \\t]*[:;»]?[ \\t]*';
const PAR = '(?:[ \\t]*\\([^)\\n]*\\))?'; // keterangan bahasa Inggris dalam kurung, mis. "Nama (Name) :"
const NL = '(?:[ \\t]*\\n)+';
const COL = '[ \\t]*[:;»][ \\t]*'; // label teks wajib bertanda titik dua (hindari salah tangkap kata biasa)
const clip = (s, n = 120) => String(s || '').replace(/\s+/g, ' ').replace(/^[\s:;|»\-]+|[\s|~_«»]+$/g, '').trim().slice(0, n);
const iso = (s) => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? s : parseDateId(s); };

export function parseSertText(raw) {
  const text = String(raw || '').replace(/ /g, ' ');
  if (text.replace(/\s+/g, '').length < 30) return null;
  const re = (src, f = 'i') => new RegExp(src, f);
  const first = (src) => { const m = text.match(re(src)); return m ? m[1] : ''; };

  let terbit = '';
  let berlaku = '';
  // 1) rentang: "Berlaku 12-01-2024 s.d. 12-01-2029"
  const range = text.match(re(`(?:Berlaku|Valid|Masa[ \\t]+Berlaku)[^\\n\\d]{0,25}${D}[ \\t]*(?:s\\.?[ \\t]?d\\.?|sampai(?:[ \\t]+dengan)?|hingga|to|until|[-–—])[ \\t]*${D}`));
  if (range) { terbit = iso(range[1]); berlaku = iso(range[2]); }
  // 2) berlabel
  if (!berlaku) berlaku = iso(first(`(?:Berlaku[ \\t]+(?:s\\.?[ \\t]?d\\.?|sampai(?:[ \\t]+dengan)?|hingga)|Masa[ \\t]+Berlaku|Valid[ \\t]+(?:until|thru|to)|Expir(?:y|ed?|ation)(?:[ \\t]+date)?|Kedaluwarsa|Kadaluarsa|Tanggal[ \\t]+Berakhir|Berakhir)${SEP}${D}`));
  if (!terbit) terbit = iso(first(`(?:(?:^|\\n)[ \\t]*Pada[ \\t]+tanggal${PAR}|Tanggal[ \\t]+(?:Terbit|Penerbitan|Dikeluarkan|Ditetapkan|Sertifikasi)|Diterbitkan[ \\t]+(?:pada[ \\t]+)?(?:tanggal)?|Dikeluarkan[ \\t]+(?:pada[ \\t]+)?(?:tanggal)?|Issued?(?:[ \\t]+(?:date|on))?|Date[ \\t]+of[ \\t]+issue|Ditetapkan[ \\t]+di[ \\t]+[A-Za-z ]{2,25}[,]?[ \\t]*(?:pada[ \\t]+)?(?:tanggal)?)${SEP}${D}`));
  // 2b) baris tanda tangan "Jakarta, 26 April 2024" (kota, tanggal) = tanggal ditetapkan
  if (!terbit) terbit = iso(first(`(?:^|\\n)[ \\t]*[A-Za-z][A-Za-z ]{2,20},[ \\t]*${D}`));
  // 3) "berlaku selama 5 (lima) tahun"
  const yrs = text.match(re('(?:berlaku|valid)[ \\t]+(?:selama|untuk|for)(?:[ \\t]+jangka[ \\t]+waktu)?[ \\t]*[:;]?[ \\t]*(\\d{1,2})[ \\t]*(?:\\([^)]*\\)[ \\t]*)?(?:tahun|years?)'));
  // 4) fallback: dua tanggal terakhir yang masuk akal
  const all = [...text.matchAll(re(D, 'gi'))].map((m) => iso(m[1])).filter(Boolean);
  if (!berlaku && all.length >= 2) {
    const sorted = [...new Set(all)].sort();
    const a = sorted[0]; const b = sorted[sorted.length - 1];
    const span = (Date.parse(b) - Date.parse(a)) / 31557600000;
    if (span >= 0.9 && span <= 10.1) { terbit = terbit || a; berlaku = b; }
  }
  let catatan = '';
  if (!berlaku && terbit && yrs) { berlaku = addYears(terbit, +yrs[1]); catatan = `Berakhir dihitung ${yrs[1]} tahun dari tanggal ditetapkan`; }

  let nama = clip(first(`(?:Nama(?:[ \\t]+Lengkap)?|Name)${PAR}${COL}([^\\n]+)`), 80)
    .replace(/\s+(?:NRP|NIK|Tempat|Tgl|Tanggal|No\.?|Jabatan|Perusahaan)\b.*$/i, '');
  if (!nama) {
    // Sertifikat BNSP: "Dengan ini menyatakan bahwa, / This is to certify that, / <NAMA>" (toleran salah baca OCR seperti "certifu")
    const EN = '(?:This[ \\t]+is[ \\t]+to[ \\t]+certi\\w*[ \\t]+that|Awarded[ \\t]+to|Presented[ \\t]+to|Diberikan[ \\t]+kepada)[ \\t,:;.]*';
    nama = clip(first(`(?:diberikan[ \\t]+kepada|awarded[ \\t]+to|menyatakan[ \\t]+bahwa|certif(?:y|ies|u)[ \\t]+that|given[ \\t]+to)[ \\t,:;]*${NL}[ \\t]*(?:${EN}${NL}[ \\t]*)?([^\\n]+)`), 80)
      || clip(first(`(?:This[ \\t]+is[ \\t]+to[ \\t]+certi\\w*[ \\t]+that)[ \\t,:;.]*${NL}[ \\t]*([^\\n]+)`), 80)
      || clip(first('(?:diberikan[ \\t]+kepada|awarded[ \\t]+to|menyatakan[ \\t]+bahwa)[ \\t]*[:,][ \\t]*([^\\n]+)'), 80);
  }
  nama = nama.replace(/^[^A-Za-z]+/, '');
  if (/^(?:this[ \t]+is|dengan[ \t]+ini)\b/i.test(nama)) nama = '';

  const nrp = clip(first('(?:NRP|NIK[ \\t]+Karyawan|Employee[ \\t]+(?:No\\.?|ID))[ \\t]*[:;]?[ \\t]*([A-Z0-9][A-Z0-9\\-/]{3,14})'), 20);
  const jabatan = clip(first(`(?:Jabatan|Position)${COL}([^\\n]+)`), 60);
  const NOL = '(?:No(?:mor)?\\.?[ \\t]*(?:Sertifikat|Lisensi|SIO|Registrasi|Registerasi|Reg\\.?|Sertifikasi|Surat|Seri)?|Certificate[ \\t]+(?:No\\.?|Number)|Registration[ \\t]+No\\.?|License[ \\t]+No\\.?)';
  // kartu SIO: "No. Registerasi :" lalu nomor di baris berikutnya
  let no = clip(first(`No\\.?[ \\t]*Regist\\w+[ \\t]*[:;»]?${NL}[ \\t]*([0-9][^\\n]{5,50})`), 60);
  if (!no) no = clip(first(`${NOL}${PAR}${COL}([A-Za-z0-9][A-Za-z0-9\\-./_ ]{3,60})`), 60);
  if (!no) no = clip(first(`Nomor[ \\t]+Sertifikat[^\\n]*${NL}[ \\t]*([0-9][0-9A-Za-z .\\-/]{5,50})`), 60);
  // sertifikat BNSP: "No. 78000 8343 0021841 2023" (tanpa titik dua)
  if (!no) no = clip(first('(?:^|\\n)[ \\t]*No\\.[ \\t]+([0-9][0-9A-Za-z .\\-/]{6,40})'), 60);
  if (no && !/\d/.test(no)) no = '';
  const QK = `Kualifikasi[ \\t]*[\\/Il|][ \\t]*Kompetensi[ \\t]*:?${NL}[ \\t]*(?:With[^\\n]*${NL}[ \\t]*)?([^\\n]+)`;
  const area = clip(first(`Telah[ \\t]+kompeten[ \\t]+pada[ \\t]+bidang[ \\t]*:?${NL}[ \\t]*(?:Is[ \\t]+competent[^\\n]*${NL}[ \\t]*)?([^\\n]+)`), 90);
  let bidangOk = clip(first(`Okupasi${COL}([^\\n]+)`), 90)
    || clip(first(`Jabatan[ \\t]*\\/[ \\t]*Profesi${PAR}${COL}([^\\n]+)`), 90)
    || clip(first(QK), 90);
  if (bidangOk && bidangOk.length < 20 && area && !/^(?:Operator|Pelaksana)?$/i.test(area) && area !== bidangOk) bidangOk = clip(`${bidangOk} (${area})`, 90);
  const bidang = bidangOk || clip(first(`(?:Kualifikasi|Bidang|Klasifikasi|Skema(?:[ \\t]+Sertifikasi)?|Kompetensi|Jenis[ \\t]+(?:Lisensi|Pesawat|Sertifikat|Operator)|Sebagai|Kategori)${COL}([^\\n]+)`), 90);
  const lsp = clip((text.match(/(Lembaga[ \t]+Sertifikasi[ \t]+Profesi[^\n,]{0,70})/i) || [])[1], 100);
  const lsk = clip(first(`Nama[ \\t]+LSK${PAR}${SEP}([^\\n]{3,60})`), 80);
  const penerbit = lsp || lsk || clip((text.match(/(Badan[ \t]+Nasional[ \t]+Sertifikasi[ \t]+Profesi|LSP[ \t][^\n,]{3,60}|Kementerian[ \t]+(?:Ketenagakerjaan|Tenaga[ \t]+Kerja[ \t]+dan[ \t]+Transmigrasi|Energi[ \t]+dan[ \t]+Sumber[ \t]+Daya[ \t]+Mineral)|Dinas[ \t]+Tenaga[ \t]+Kerja[^\n,]{0,40}|PT\.?[ \t][A-Z][A-Za-z ]{3,40}(?:Training|Pelatihan|Sertifikasi|Safety|Indonesia))/i) || [])[1], 100);

  // Jenis: bidang pertambangan menang; sertifikat dari LSP/LSK/BNSP = kompetensi BNSP; selebihnya tebak dari kata kunci.
  const byBidang = matchSertJenis(`${bidang} ${area}`);
  const fromLsp = /Badan[ \t]+Nasional[ \t]+Sertifikasi|Lembaga[ \t]+Sertifikasi|\bLSP\b|\bLSK\b|Sertifikat[ \t]+Kompetensi/i.test(text);
  const jenis_key = (byBidang === 'kompetensi-tambang' ? byBidang : '') || (fromLsp ? 'bnsp' : '') || byBidang || matchSertJenis(text.slice(0, 1500)) || '';
  if (!berlaku && !nama && !no) return null;
  if (!berlaku && jenis_key && terbit && SERT_BY_KEY[jenis_key].tahun) {
    berlaku = addYears(terbit, SERT_BY_KEY[jenis_key].tahun);
    catatan = `Berlaku dihitung ${SERT_BY_KEY[jenis_key].tahun} tahun dari tanggal terbit menurut acuan regulasi; cek sertifikat`;
  }
  return { nama, nrp, jabatan, jenis_key: jenis_key || 'lainnya', bidang, no_sertifikat: no, penerbit, tgl_terbit: terbit, berlaku_sampai: berlaku, catatan };
}
