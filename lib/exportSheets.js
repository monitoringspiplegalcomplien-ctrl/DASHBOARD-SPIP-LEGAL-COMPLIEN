import { db } from './db';
import { fmtDate, jakartaToday, MONTHS } from './format';
import { parseFilters, statsBy, sumRows } from './stats';
import { KATEGORI_ORDER } from './spip';
import { monthlyMap, inspectionDates } from './history';
import { loadTemuan } from './temuan';
import { loadBoard, loadHistory, loadP2hTemuan, tplName } from './p2h';
import { P2H_STATUS } from './p2hTemplates';
import { loadKalibrasi } from './kalibrasi';
import { sisaText, layakText } from './kalibrasiShared';
import { tipeName } from './recomShared';

// Pembuat sheet Excel untuk data yang tampil di tiap halaman aplikasi.
// Setiap fungsi mengembalikan array { name, aoa, widths } yang dirangkai menjadi satu file oleh API ekspor.

const d = (s) => (s ? fmtDate(s) : '');
const STATUS_TEMUAN = { menunggu: 'Menunggu', progres: 'Progres', closing: 'Closing' };
const num = (v) => (v == null ? '' : v);

// Halaman Dashboard dan Achievement memakai angka yang sama (plan, inspeksi, temuan, follow up).
export async function achievementSheets(query = {}) {
  const f = parseFilters(query);
  const [detail, perDept] = await Promise.all([
    statsBy(f, ['kategori', 'distrik', 'jenis', 'detail']),
    statsBy(f, ['kategori', 'dept']),
  ]);
  const H = ['Jumlah plan', 'Belum inspeksi', 'Tidak ada temuan', 'Temuan belum follow up', 'Temuan sudah follow up', 'ACH inspeksi (%)'];
  const cells = (s) => [s.plan, s.belum, s.tanpa, s.bfu, s.fu, Math.round(s.ach * 1000) / 10];
  const ord = (a, b) => KATEGORI_ORDER.indexOf(a.kategori) - KATEGORI_ORDER.indexOf(b.kategori);

  const ring = [['Kategori SPIP', ...H]];
  KATEGORI_ORDER.forEach((k) => ring.push([k, ...cells(sumRows(detail.filter((r) => r.kategori === k)))]));
  ring.push(['Total', ...cells(sumRows(detail))]);

  const rinci = [['Kategori SPIP', 'Distrik', 'Jenis', 'Detail jenis', ...H]];
  [...detail].sort(ord).forEach((r) => rinci.push([r.kategori, r.distrik, r.jenis, r.detail, ...cells(r)]));

  const dept = [['Kategori SPIP', 'Dept', ...H]];
  [...perDept].sort(ord).forEach((r) => dept.push([r.kategori, r.dept, ...cells(r)]));

  const info = [['Filter', 'Nilai'], ['Mulai', f.start || 'semua'], ['Sampai', f.end || 'semua'], ['Distrik', f.d || 'semua'], ['Kategori', f.k || 'semua'], ['Jenis', f.j || 'semua'], ['Diunduh', fmtDate(jakartaToday())]];
  return [
    { name: 'Ringkasan per kategori', aoa: ring, widths: [18, 14, 14, 16, 22, 22, 16] },
    { name: 'Per distrik, jenis, detail', aoa: rinci, widths: [16, 14, 30, 30, 14, 14, 16, 22, 22, 16] },
    { name: 'Per dept', aoa: dept, widths: [16, 14, 14, 14, 16, 22, 22, 16] },
    { name: 'Filter', aoa: info, widths: [14, 24] },
  ];
}

// Halaman Riwayat: status inspeksi per bulan untuk semua unit pada satu tahun.
export async function riwayatSheets({ d: dis = '', p = '', k = '', j = '', y = '' } = {}) {
  const today = jakartaToday();
  const thisYear = Number(today.slice(0, 4));
  const yr = parseInt(y, 10);
  const year = yr >= 2000 && yr <= thisYear + 1 ? yr : thisYear;
  const conds = ['a.is_active'];
  const params = [];
  const add = (sql, v) => { params.push(v); conds.push(sql.replace('?', `$${params.length}`)); };
  if (dis) add('a.distrik = ?', dis);
  if (p) add('a.dept = ?', p);
  if (k) add('a.kategori = ?', k);
  if (j) add('a.jenis = ?', j);
  const rows = await db().query(
    `SELECT a.id, a.slug, a.distrik, a.dept, a.kode_aset, a.kategori, a.jenis, a.detail_jenis, a.lokasi, a.periode,
            a.last_inspection::text AS last_inspection, a.has_finding
       FROM assets a WHERE ${conds.join(' AND ')}
      ORDER BY a.kategori, a.jenis, a.detail_jenis, a.kode_aset, a.lokasi LIMIT 20000`,
    params
  );
  const [months, dates] = await Promise.all([monthlyMap(rows, year), inspectionDates(rows, year)]);
  const curIdx = year === thisYear ? Number(today.slice(5, 7)) - 1 : 11;
  const aoa = [['No', 'Kode unit', 'Kategori SPIP', 'Jenis', 'Detail jenis', 'Lokasi', 'Distrik', 'Dept', 'Periode', ...MONTHS, 'Bulan sudah diinspeksi', 'Riwayat tanggal inspeksi']];
  rows.forEach((r, i) => {
    const m = months[r.id];
    const cell = (v, idx) => (v === 1 ? 'Sudah' : v === 2 ? 'Temuan' : idx > curIdx ? '' : 'Belum');
    aoa.push([i + 1, r.kode_aset, r.kategori, r.jenis, r.detail_jenis, r.lokasi, r.distrik, r.dept, r.periode, ...m.map(cell), m.filter(Boolean).length,
      dates[r.id].map((x) => `${fmtDate(x.d)}${x.tem ? ' (temuan)' : ''}`).join(', ')]);
  });
  const sheetName = `Riwayat ${year}`;
  return [{ name: sheetName, aoa, widths: [5, 14, 14, 28, 28, 26, 12, 8, 16, ...MONTHS.map(() => 8), 12, 50] }];
}

// Halaman Temuan: daftar temuan beserta peringkat dan riwayat perbaikannya.
export async function temuanSheets(query = {}) {
  const f = parseFilters(query);
  const data = await loadTemuan({ start: f.from, end: f.to, k: f.k, j: f.j, d: f.d });
  const ring = [
    ['Indikator', 'Nilai'],
    ['Total temuan', data.total], ['Unit terdampak', data.unitCount], ['Menunggu', data.menunggu], ['Progres perbaikan', data.progres], ['Closing', data.closing],
    ['Rata-rata lead time temuan ke progres (hari)', num(data.lead.progres)], ['Rata-rata progres ke closing (hari)', num(data.lead.closing)], ['Rata-rata total temuan ke closing (hari)', num(data.lead.total)],
    ['Periode', `${f.start ? fmtDate(f.start) : 'semua'} s.d. ${f.end ? fmtDate(f.end) : 'semua'}`],
  ];
  const list = [['No', 'Tanggal temuan', 'Kode unit', 'Kategori SPIP', 'Jenis', 'Detail jenis', 'Lokasi', 'Distrik', 'Poin temuan', 'Keterangan', 'Pemeriksa', 'NRP', 'Peringkat poin', 'Frekuensi poin', 'Status', 'Tanggal progres', 'Tanggal closing', 'Lead time ke progres (hari)', 'Progres ke closing (hari)', 'Total ke closing (hari)', 'Umur berjalan (hari)']];
  data.detail.forEach((r, i) => list.push([i + 1, d(r.tgl), r.kode_aset, r.kategori, r.jenis, r.detail_jenis, r.lokasi, r.distrik, r.poin, r.ket, r.pemeriksa, r.nrp, r.rank, r.frek, STATUS_TEMUAN[r.status] || r.status, d(r.tgl_progres), d(r.tgl_closing), num(r.lt_progres), num(r.lt_closing), num(r.lt_total), num(r.umur)]));
  const rank = [['Peringkat', 'Poin temuan', 'Jumlah temuan', 'Unit terdampak', 'Terbuka', 'Terakhir']];
  data.poinRank.forEach((g) => rank.push([g.rank, g.label, g.jumlah, g.unit, g.menunggu, d(g.terakhir)]));
  const jenis = [['Peringkat', 'Jenis (kategori)', 'Jumlah temuan', 'Unit terdampak', 'Terakhir']];
  data.jenisRank.forEach((g) => jenis.push([g.rank, g.label, g.jumlah, g.unit, d(g.terakhir)]));
  const unit = [['Peringkat', 'Kode unit dan item', 'Jumlah temuan', 'Terbuka', 'Terakhir']];
  data.unitRank.forEach((g) => unit.push([g.rank, g.label, g.jumlah, g.menunggu, d(g.terakhir)]));
  const log = [['Tanggal catat', 'Kode unit', 'Item', 'Kategori SPIP', 'Poin temuan', 'Tanggal temuan', 'Status', 'Nama', 'NRP', 'Catatan']];
  data.riwayat.forEach((l) => log.push([d(l.tgl), l.kode, l.item, l.kategori, l.poin, d(l.tgl_temuan), STATUS_TEMUAN[l.status] || l.status, l.name, l.nrp, l.note]));
  return [
    { name: 'Ringkasan', aoa: ring, widths: [48, 26] },
    { name: 'Daftar temuan', aoa: list, widths: [5, 14, 14, 14, 26, 26, 26, 12, 50, 36, 22, 12, 10, 10, 12, 14, 14, 14, 14, 14, 14] },
    { name: 'Peringkat poin', aoa: rank, widths: [10, 60, 14, 14, 10, 14] },
    { name: 'Peringkat jenis', aoa: jenis, widths: [10, 50, 14, 14, 14] },
    { name: 'Unit paling sering', aoa: unit, widths: [10, 50, 14, 10, 14] },
    { name: 'Riwayat perbaikan', aoa: log, widths: [14, 14, 26, 14, 50, 14, 12, 22, 12, 36] },
  ];
}

// Halaman P2H: status hari ini, riwayat pengisian, dan temuan (poin rusak).
export async function p2hSheets({ start = '', end = '' } = {}) {
  const today = jakartaToday();
  const [board, hist, tem] = await Promise.all([
    loadBoard({ tgl: today }),
    loadHistory({ limit: 30000 }),
    loadP2hTemuan({ start, end }),
  ]);
  const lab = (s) => (s === 'belum' ? 'Belum P2H' : (P2H_STATUS[s] && P2H_STATUS[s].label) || s);
  const papan = [['No', 'Kode unit', 'Jenis alat', 'Lokasi', 'Status', 'Nama operator', 'NRP', 'HM / jam kerja', 'Shift', 'Jam', 'Poin rusak', 'Pengisian hari ini']];
  board.rows.forEach((r, i) => papan.push([i + 1, r.kode, tplName(r.tpl_key), r.lokasi, lab(r.status), r.nama, r.nrp, r.meter, r.shift, r.jam, r.lid ? r.rusak : '', r.kali]));
  const inRange = (r) => (!start || r.tgl >= start) && (!end || r.tgl <= end);
  const riw = [['Tanggal', 'Shift', 'Jam', 'Kode unit', 'Jenis alat', 'Lokasi', 'Nama operator', 'NRP', 'HM / jam kerja', 'Status', 'Poin rusak', 'Catatan']];
  hist.filter(inRange).forEach((r) => riw.push([d(r.tgl), r.shift, r.jam, r.kode, tplName(r.tpl_key), r.lokasi, r.nama, r.nrp, r.meter, lab(r.status), r.rusak, r.catatan]));
  const tm = [['Tanggal', 'Shift', 'Kode unit', 'Jenis alat', 'Lokasi', 'Poin rusak', 'Keterangan', 'Poin kritis', 'Pemeriksa', 'NRP', 'Status', 'Tanggal progres', 'Tanggal closing', 'Lead time ke progres (hari)', 'Progres ke closing (hari)', 'Total ke closing (hari)', 'Umur berjalan (hari)']];
  tem.detail.forEach((r) => tm.push([d(r.tgl), r.shift, r.kode, r.item, r.lokasi, r.poin, r.ket, r.kritis ? 'Ya' : 'Tidak', r.pemeriksa, r.nrp, STATUS_TEMUAN[r.status] || r.status, d(r.tgl_progres), d(r.tgl_closing), num(r.lt_progres), num(r.lt_closing), num(r.lt_total), num(r.umur)]));
  return [
    { name: `Status ${fmtDate(today).replace(/\//g, '-')}`, aoa: papan, widths: [5, 14, 30, 24, 20, 22, 12, 14, 10, 8, 10, 12] },
    { name: 'Riwayat P2H', aoa: riw, widths: [12, 10, 8, 14, 30, 24, 22, 12, 14, 20, 10, 40] },
    { name: 'Temuan P2H', aoa: tm, widths: [12, 10, 14, 30, 24, 50, 36, 10, 22, 12, 12, 14, 14, 14, 14, 14, 14] },
  ];
}

// Halaman Kalibrasi: status terkini tiap alat dan seluruh riwayat kalibrasi.
export async function kalibrasiSheets() {
  const { rows } = await loadKalibrasi({});
  const aoa = [['No', 'Kode alat', 'Jenis alat', 'Interval (bulan)', 'Merk / type', 'No. seri', 'Lokasi', 'Tanggal kalibrasi', 'Berlaku sampai', 'Sisa', 'Status', 'Kelayakan', 'Lembaga', 'No. sertifikat', 'Catatan kalibrasi', 'Keterangan alat', 'Jumlah riwayat']];
  rows.forEach((r, i) => aoa.push([i + 1, r.kode, r.jenis, num(r.bulan), r.merk, r.no_seri, r.lokasi, d(r.tgl), d(r.berlaku), r.berlaku ? sisaText(r.st.days) : '', r.st.label, layakText(r.st), r.lembaga, r.no_sertifikat, r.catatan, r.keterangan, r.riwayat]));
  const logs = await db().query(
    `SELECT a.kode, a.jenis_key, a.merk, a.no_seri, a.lokasi, l.tgl_kalibrasi::text AS tgl, l.berlaku_sampai::text AS berlaku, l.lembaga, l.no_sertifikat, l.catatan,
            to_char(l.created_at AT TIME ZONE 'Asia/Jakarta', 'DD/MM/YYYY HH24:MI') AS dicatat
       FROM kalibrasi_log l JOIN kalibrasi_alat a ON a.id = l.alat_id
      WHERE a.is_active ORDER BY a.kode, l.berlaku_sampai DESC, l.id DESC`
  );
  const jenisOf = new Map(rows.map((r) => [r.jenis_key, r.jenis]));
  const riw = [['Kode alat', 'Jenis alat', 'Merk / type', 'No. seri', 'Lokasi', 'Tanggal kalibrasi', 'Berlaku sampai', 'Lembaga', 'No. sertifikat', 'Catatan', 'Dicatat pada']];
  logs.forEach((r) => riw.push([r.kode, jenisOf.get(r.jenis_key) || r.jenis_key, r.merk, r.no_seri, r.lokasi, d(r.tgl), d(r.berlaku), r.lembaga, r.no_sertifikat, r.catatan, r.dicatat]));
  return [
    { name: 'Status alat', aoa, widths: [5, 12, 34, 10, 30, 16, 22, 14, 14, 16, 14, 34, 28, 22, 30, 30, 10] },
    { name: 'Riwayat kalibrasi', aoa: riw, widths: [12, 34, 30, 16, 22, 14, 14, 28, 22, 30, 18] },
  ];
}

// Halaman Recom: temuan deviasi dan riwayat commissioning (sheet status unit sudah ada di ekspor recom).
export async function recomExtraSheets() {
  const dev = await db().query(
    `SELECT u.kode, u.area, l.tipe, l.periode, dv.deviasi, dv.kode_bahaya, dv.pic, dv.follow_up
       FROM recom_dev dv JOIN recom_log l ON l.id = dv.log_id JOIN recom_unit u ON u.id = l.unit_id
      WHERE u.is_active ORDER BY u.area, u.kode, dv.id`
  );
  const log = await db().query(
    `SELECT u.kode, u.merk, u.perusahaan, u.area, l.tipe, l.periode, l.tgl_recom::text AS a, l.tgl_lulus::text AS b, l.berlaku_sampai::text AS c,
            l.status_recom, l.hm::float8 AS hm, l.e_drive::text AS e, l.keterangan
       FROM recom_log l JOIN recom_unit u ON u.id = l.unit_id
      WHERE u.is_active ORDER BY u.area, u.kode, COALESCE(l.tgl_lulus, l.tgl_recom, l.created_at::date) DESC, l.id DESC`
  );
  const A = [['Kode unit', 'Area', 'Jenis', 'Periode', 'Deviasi / temuan', 'Kode bahaya', 'PIC', 'Follow up']];
  dev.forEach((r) => A.push([r.kode, r.area, r.tipe ? tipeName(r.tipe) : '', r.periode, r.deviasi, r.kode_bahaya, r.pic, r.follow_up]));
  const B = [['Kode unit', 'Merk / model', 'Perusahaan', 'Area', 'Jenis', 'Periode', 'Tanggal recom', 'Tanggal lulus', 'Berlaku sampai', 'Status', 'KM / HM', 'Tanggal upload E-DRIVE', 'Keterangan']];
  log.forEach((r) => B.push([r.kode, r.merk, r.perusahaan, r.area, r.tipe ? tipeName(r.tipe) : '', r.periode, d(r.a), d(r.b), d(r.c), r.status_recom, num(r.hm), d(r.e), r.keterangan]));
  return [
    { name: 'Temuan deviasi', aoa: A, widths: [12, 28, 16, 18, 60, 14, 18, 12] },
    { name: 'Riwayat recom', aoa: B, widths: [12, 22, 12, 28, 16, 18, 14, 14, 14, 14, 10, 16, 30] },
  ];
}
