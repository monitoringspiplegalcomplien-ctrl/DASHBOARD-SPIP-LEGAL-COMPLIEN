export const fmt = (n) => Number(n || 0).toLocaleString('id-ID');
export const pct = (x) => `${((x || 0) * 100).toFixed(1).replace('.', ',')}%`;
export const achClass = (p) => (p >= 1 ? 'ok' : p >= 0.8 ? 'warn' : 'bad');
export const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));

export function fmtDate(s) {
  if (!s) return '–';
  const [y, m, d] = String(s).slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

// Tanggal hari ini menurut WIB (UTC+7), format YYYY-MM-DD
export function jakartaToday() {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

export function addDays(iso, n) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// Awal bulan berjalan (WIB), format YYYY-MM-DD
export const monthStart = (iso = jakartaToday()) => `${iso.slice(0, 7)}-01`;

// Akhir bulan dari sebuah tanggal ISO
export function monthEnd(iso = jakartaToday()) {
  const d = new Date(`${iso.slice(0, 7)}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + 1, 0);
  return d.toISOString().slice(0, 10);
}

// Bulan sebelumnya: { start, end }
export function prevMonth(iso = jakartaToday()) {
  const d = new Date(`${iso.slice(0, 7)}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - 1, 1);
  const start = d.toISOString().slice(0, 10);
  return { start, end: monthEnd(start) };
}

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

// Selisih hari kalender antara dua tanggal ISO (b - a). Kosong bila salah satu kosong.
export function diffDays(a, b) {
  if (!a || !b) return null;
  const d = Math.round((Date.parse(`${String(b).slice(0, 10)}T00:00:00Z`) - Date.parse(`${String(a).slice(0, 10)}T00:00:00Z`)) / 86400000);
  return Number.isFinite(d) ? Math.max(0, d) : null;
}
export const fmtDays = (n) => (n == null ? '–' : `${n} hari`);

// Jendela periode inspeksi menurut kolom Periode aset. Jendela mengikuti kalender:
// Monthly = bulan berjalan, Every 3 Months = Jan-Mar / Apr-Jun / Jul-Sep / Okt-Des, Every 6 Months = Jan-Jun / Jul-Des,
// Yearly = Jan-Des, Weekly = minggu berjalan (Senin-Minggu). Inspeksi di mana pun dalam jendela dihitung "Sudah".
export function periodMonths(periode) {
  const s = String(periode || '').toLowerCase();
  if (/week|minggu/.test(s)) return 0;
  const m = s.match(/(\d+)\s*(?:month|bulan)/);
  let n = m ? parseInt(m[1], 10) : 0;
  if (!n) n = /year|tahun|annual/.test(s) ? 12 : /semester|half/.test(s) ? 6 : /quarter|triwulan|kuartal/.test(s) ? 3 : 1;
  return Math.min(12, Math.max(1, n));
}

const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

// { start, end, label } jendela periode yang memuat tanggal iso
export function periodWindow(periode, iso = jakartaToday()) {
  const n = periodMonths(periode);
  if (n === 0) {
    const d = new Date(`${iso}T00:00:00Z`);
    const back = (d.getUTCDay() + 6) % 7;
    const start = addDays(iso, -back);
    const end = addDays(start, 6);
    const f = (x) => `${Number(x.slice(8, 10))} ${BLN[Number(x.slice(5, 7)) - 1]}`;
    return { start, end, label: `${f(start)} – ${f(end)}` };
  }
  const y = Number(iso.slice(0, 4));
  const m0 = Math.floor((Number(iso.slice(5, 7)) - 1) / n) * n;
  const start = `${y}-${String(m0 + 1).padStart(2, '0')}-01`;
  const m1 = Math.min(11, m0 + n - 1);
  const end = monthEnd(`${y}-${String(m1 + 1).padStart(2, '0')}-01`);
  return { start, end, label: n === 1 ? `${BLN[m0]} ${y}` : `${BLN[m0]} – ${BLN[m1]} ${y}` };
}
