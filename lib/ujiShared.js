// Fungsi murni (aman dipakai di browser dan server).
import { isDate, jakartaToday } from './format';

export const SOON_DAYS = 60; // "segera habis" bila sisa masa berlaku <= 60 hari
export const JENIS_PEMERIKSAAN = ['Pertama', 'Berkala', 'Re-sertifikasi', 'Setelah modifikasi / perbaikan'];

const DAY = 86400000;
export function daysLeft(berlaku, today = jakartaToday()) {
  if (!isDate(berlaku)) return null;
  return Math.round((Date.parse(`${berlaku}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY);
}

// kedaluwarsa: sudah lewat. segera: sisa <= SOON_DAYS. berlaku: sisanya.
export function statusOf(berlaku, today) {
  const d = daysLeft(berlaku, today);
  if (d === null) return { key: 'tidak', label: 'Tanpa tanggal', days: null };
  if (d < 0) return { key: 'exp', label: 'Kedaluwarsa', days: d };
  if (d <= SOON_DAYS) return { key: 'soon', label: 'Segera habis', days: d };
  return { key: 'ok', label: 'Berlaku', days: d };
}

export function sisaText(days) {
  if (days === null || days === undefined) return '–';
  if (days < 0) return `lewat ${Math.abs(days)} hari`;
  if (days === 0) return 'berakhir hari ini';
  return `${days} hari lagi`;
}

export const clean = (v, n = 200) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

// Kunci unit: aset terhubung > kode unit > jenis + no seri. Dipakai untuk mengelompokkan riwayat satu unit.
export function unitKeyOf({ asset_id, kode_unit, jenis_alat, no_seri }) {
  if (asset_id) return `a:${asset_id}`;
  if (clean(kode_unit)) return `k:${clean(kode_unit).toUpperCase()}`;
  return `s:${clean(jenis_alat).toUpperCase()}|${clean(no_seri).toUpperCase()}`;
}

export function normalizeRow(r) {
  return {
    kode_unit: clean(r.kode_unit, 60),
    jenis_alat: clean(r.jenis_alat),
    merk_type: clean(r.merk_type),
    no_seri: clean(r.no_seri, 100),
    kapasitas: clean(r.kapasitas, 80),
    lokasi: clean(r.lokasi),
    no_surat: clean(r.no_surat, 120),
    jenis_pemeriksaan: clean(r.jenis_pemeriksaan, 60),
    tanggal_uji: isDate(r.tanggal_uji) ? r.tanggal_uji : '',
    berlaku_sampai: isDate(r.berlaku_sampai) ? r.berlaku_sampai : '',
    penerbit: clean(r.penerbit, 200),
    catatan: clean(r.catatan, 400),
    file_id: Number.isInteger(Number(r.file_id)) && Number(r.file_id) > 0 ? Number(r.file_id) : null,
    file_page: Number.isInteger(Number(r.file_page)) && Number(r.file_page) > 0 ? Number(r.file_page) : null,
  };
}

export function rowErrors(r) {
  const e = [];
  if (!r.kode_unit && !r.no_seri) e.push('Isi kode unit atau no. seri');
  if (!r.jenis_alat) e.push('Jenis alat kosong');
  if (!r.berlaku_sampai) e.push('Tanggal berlaku sampai kosong atau salah');
  if (r.tanggal_uji && r.berlaku_sampai && r.berlaku_sampai < r.tanggal_uji) e.push('Berlaku sampai lebih awal dari tanggal uji');
  return e;
}

// Sertifikat terbaru tiap unit (berlaku_sampai terbesar) + jumlah riwayat. Filter: st (exp|soon|ok), jenis, q.
