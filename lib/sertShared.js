// Fungsi murni sertifikat keahlian / kompetensi personel (aman dipakai di browser dan server).
import { isDate } from './format';
import { statusOf, sisaText, daysLeft, SOON_DAYS, clean } from './ujiShared';

export { sisaText, SOON_DAYS, daysLeft, clean };

// Status mengikuti tanggal "berlaku sampai" yang tertulis di sertifikat. Kolom `tahun` hanya acuan
// bila sertifikat tidak mencantumkan tanggal berakhir (diisi hanya untuk yang sudah terverifikasi di regulasi).
export const SERT_JENIS = [
  { key: 'lisensi-k3-angkat', name: 'Lisensi K3 / SIO Operator, Teknisi, Juru Ikat (pesawat angkat dan angkut)', short: 'SIO angkat-angkut', tahun: 5,
    dasar: 'Permenaker No. 8 Tahun 2020 Pasal 162: berlaku 5 tahun, dapat diperpanjang 5 tahun; permohonan perpanjangan paling lambat 30 hari sebelum berakhir',
    kw: 'sio, surat izin operator, lisensi k3, forklift, crane, overhead, juru ikat, rigger, operator pesawat angkat, pesawat angkat' },
  { key: 'lisensi-k3-lain', name: 'Lisensi K3 Operator / Teknisi (pesawat uap, bejana tekan, tenaga dan produksi)', short: 'SIO / lisensi K3 lainnya', tahun: null,
    dasar: 'Permenaker No. 37 Tahun 2016 (bejana tekan dan tangki timbun) dan No. 38 Tahun 2016 (pesawat tenaga dan produksi); ikuti masa berlaku pada lisensi',
    kw: 'bejana tekan, pesawat uap, boiler, kompresor, genset, pesawat tenaga, teknisi k3, lisensi k3 operator' },
  { key: 'ahli-k3', name: 'Ahli K3 / Petugas K3 (Kemnaker)', short: 'Ahli K3', tahun: null,
    dasar: 'Peraturan Kemnaker tentang Ahli K3; ikuti masa berlaku pada surat keterangan / sertifikat',
    kw: 'ahli k3, ahli keselamatan dan kesehatan kerja, ahli muda k3, ahli madya k3, ahli utama k3, petugas k3' },
  { key: 'bnsp', name: 'Sertifikat Kompetensi BNSP / LSP (juru las, mekanik, operator, dll.)', short: 'Kompetensi BNSP', tahun: 3,
    dasar: 'PP No. 10 Tahun 2018 tentang BNSP: sertifikat kompetensi umumnya berlaku 3 tahun; tetap ikuti tanggal di sertifikat',
    kw: 'bnsp, badan nasional sertifikasi profesi, lsp, lembaga sertifikasi profesi, kompetensi, juru las, welder, mekanik, skk, sertifikat kompetensi kerja, jasa konstruksi, lpjk, sertifikat kompetensi, ketenagalistrikan, sktt, pltd' },
  { key: 'kompetensi-tambang', name: 'Kompetensi / kewenangan pertambangan (pengawas operasional, KTT, juru ledak, dll.)', short: 'Kompetensi pertambangan', tahun: null,
    dasar: 'KepmenESDM No. 1827 K/30/MEM/2018 (kaidah teknik pertambangan yang baik); ikuti masa berlaku pada sertifikat',
    kw: 'pengawas operasional, pengawas teknik, kepala teknik tambang, juru ledak, minerba, esdm, kaidah teknik' },
  { key: 'p3k', name: 'Petugas Pertolongan Pertama pada Kecelakaan (P3K)', short: 'Petugas P3K', tahun: null,
    dasar: 'Permenaker No. 15 Tahun 2008 (P3K di tempat kerja); ikuti masa berlaku pada sertifikat',
    kw: 'p3k, pertolongan pertama, first aid, first aider' },
  { key: 'kebakaran', name: 'Petugas / Regu Penanggulangan Kebakaran', short: 'Penanggulangan kebakaran', tahun: null,
    dasar: 'Kepmenaker No. 186 Tahun 1999 (unit penanggulangan kebakaran di tempat kerja); ikuti masa berlaku pada sertifikat',
    kw: 'kebakaran, fire, damkar, penanggulangan kebakaran, apar, fire warden' },
  { key: 'internal', name: 'SIO / izin internal perusahaan (KIMPER, SIMPER, izin mengoperasikan alat)', short: 'SIO internal', tahun: null,
    dasar: 'Prosedur internal perusahaan; ikuti masa berlaku pada kartu. Diterbitkan setelah pemegang memiliki sertifikat kompetensi',
    kw: 'simper, kimper, izin internal, surat izin mengemudi perusahaan, izin mengoperasikan, otorisasi' },
  { key: 'lainnya', name: 'Lainnya', short: 'Lainnya', tahun: null, dasar: 'Ikuti masa berlaku pada sertifikat', kw: '' },
];
export const SERT_BY_KEY = Object.fromEntries(SERT_JENIS.map((j) => [j.key, j]));
export const sertName = (k) => (SERT_BY_KEY[k] ? SERT_BY_KEY[k].short : k);

const kws = (j) => j.kw.split(',').map((x) => x.trim()).filter(Boolean);
// Tebak jenis dari teks / isian bebas; kata kunci terpanjang menang.
export function matchSertJenis(raw) {
  const s = String(raw || '').toLowerCase();
  if (!s.trim()) return '';
  const exact = SERT_JENIS.find((j) => j.key === s.trim() || j.short.toLowerCase() === s.trim() || j.name.toLowerCase() === s.trim());
  if (exact) return exact.key;
  let best = ''; let len = 0;
  SERT_JENIS.forEach((j) => kws(j).forEach((k) => {
    const re = new RegExp(`(^|[^a-z0-9])${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`);
    if (re.test(s) && k.length > len) { best = j.key; len = k.length; }
  }));
  return best;
}

export function addYears(dateStr, n) {
  if (!isDate(dateStr)) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const t = new Date(Date.UTC(y + n, m - 1, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  t.setUTCDate(Math.min(d, last));
  return t.toISOString().slice(0, 10);
}

// Kunci orang: nama tanpa tanda baca dan gelar umum, huruf kecil.
export function personKey(nama) {
  return String(nama || '').toLowerCase().replace(/\b(ir|dr|drs|h|hj|st|mt|se|sh|s\.?kom|amd|a\.?md|s\.?t|m\.?t)\b\.?/g, ' ').replace(/[^a-z0-9]/g, '');
}

export const sertStatus = (berlaku, today) => statusOf(berlaku, today);

export function sertErrors(r) {
  const e = [];
  if (clean(r.nama).length < 3) e.push('Nama minimal 3 huruf');
  if (!SERT_BY_KEY[r.jenis_key]) e.push('Pilih jenis sertifikat');
  if (!isDate(r.berlaku_sampai)) e.push('Tanggal berlaku sampai wajib diisi');
  if (r.tgl_terbit && !isDate(r.tgl_terbit)) e.push('Tanggal terbit tidak valid');
  if (isDate(r.tgl_terbit) && isDate(r.berlaku_sampai) && r.berlaku_sampai < r.tgl_terbit) e.push('Berlaku sampai lebih awal dari tanggal terbit');
  return e;
}
