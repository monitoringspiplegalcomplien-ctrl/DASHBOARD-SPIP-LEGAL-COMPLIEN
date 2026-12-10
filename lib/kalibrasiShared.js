// Fungsi murni data kalibrasi (aman dipakai di browser dan server).
import { isDate, jakartaToday } from './format';
import { daysLeft, sisaText } from './ujiShared';

export { sisaText };

export const SOON_KAL = 30; // "segera habis" bila sisa masa berlaku kalibrasi <= 30 hari

// Alat ukur wajib kalibrasi beserta interval (bulan) menurut tabel interval kalibrasi.
export const KAL_JENIS = [
  { key: 'tyre-gauge', name: 'Tyre inflator pressure gauge', bulan: 6, ket: '' },
  { key: 'torque-kritis', name: 'Torque wrench untuk pekerjaan kritis', bulan: 3, ket: '' },
  { key: 'torque-rutin', name: 'Torque wrench penggunaan rutin', bulan: 6, ket: '' },
  { key: 'torque-normal', name: 'Torque wrench penggunaan normal', bulan: 12, ket: '' },
  { key: 'master-torque', name: 'Master kalibrasi', bulan: 12, ket: 'Berdasarkan evaluasi dan rekomendasi pabrikan' },
];
export const KAL_BY_KEY = Object.fromEntries(KAL_JENIS.map((j) => [j.key, j]));
// Mencocokkan teks jenis (impor banyak alat) ke jenis kalibrasi.
export function matchJenis(text) {
  const s = String(text || '').trim().toLowerCase();
  if (!s) return null;
  if (KAL_BY_KEY[s]) return KAL_BY_KEY[s];
  const exact = KAL_JENIS.find((j) => j.name.toLowerCase() === s);
  if (exact) return exact;
  if (s.includes('master') || s.includes('analyzer') || s.includes('analyser')) return KAL_BY_KEY['master-torque'];
  if (s.includes('tyre') || s.includes('inflator') || s.includes('pressure gauge') || s.includes('gauge')) return KAL_BY_KEY['tyre-gauge'];
  if (s.includes('torque') || s.includes('torsi')) {
    if (s.includes('krit')) return KAL_BY_KEY['torque-kritis'];
    if (s.includes('rutin')) return KAL_BY_KEY['torque-rutin'];
    if (s.includes('normal')) return KAL_BY_KEY['torque-normal'];
  }
  return null;
}

export const kalJenis = (key) => KAL_BY_KEY[key] || null;
export const intervalText = (bulan) => `${bulan} bulan`;

// Tambah bulan ke tanggal YYYY-MM-DD (hari dipotong ke akhir bulan bila perlu).
export function addMonths(dateStr, n) {
  if (!isDate(dateStr)) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  t.setUTCDate(Math.min(d, last));
  return t.toISOString().slice(0, 10);
}

// belum: belum pernah dikalibrasi. exp: lewat masa berlaku. soon: sisa <= SOON_KAL hari. ok: berlaku.
export function kalStatus(berlaku, today = jakartaToday()) {
  if (!berlaku) return { key: 'belum', label: 'Belum kalibrasi', layak: false, days: null };
  const d = daysLeft(berlaku, today);
  if (d === null) return { key: 'belum', label: 'Belum kalibrasi', layak: false, days: null };
  if (d < 0) return { key: 'exp', label: 'Expired', layak: false, days: d };
  if (d <= SOON_KAL) return { key: 'soon', label: 'Segera habis', layak: true, days: d };
  return { key: 'ok', label: 'Berlaku', layak: true, days: d };
}

export const KAL_PILL = { ok: 'ok', soon: 'warn', exp: 'bad', belum: 'bad' };
export const layakText = (st) => (st.key === 'belum' ? 'TIDAK LAYAK: BELUM KALIBRASI' : st.key === 'exp' ? 'TIDAK LAYAK: KALIBRASI EXPIRED' : st.key === 'soon' ? 'LAYAK, SEGERA KALIBRASI ULANG' : 'LAYAK DIGUNAKAN');

// Keterangan waktu: berapa lama sejak dikalibrasi dan sisa / lewat masa berlaku.
export function umurText(tgl, today = jakartaToday()) {
  if (!isDate(tgl)) return '–';
  const d = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${tgl}T00:00:00Z`)) / 86400000);
  if (d <= 0) return 'hari ini';
  return `${d} hari lalu`;
}
