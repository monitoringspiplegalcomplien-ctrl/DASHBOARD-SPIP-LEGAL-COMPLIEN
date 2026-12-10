import { db } from './db';
import { jakartaToday } from './format';
import { RECOM_STATUS, recomStatus, normStatus, clean } from './recomShared';

const one = (v) => (Array.isArray(v) ? v[0] : v) || '';
export const recomParams = (sp = {}) => ({
  area: one(sp.area).slice(0, 80),
  st: ['ok', 'soon', 'exp', 'belum', 'masalah', 'scrap', 'mutasi', 'standby', 'breakdown'].includes(one(sp.st)) ? one(sp.st) : '',
  tipe: ['commissioning', 'recommissioning'].includes(one(sp.tipe)) ? one(sp.tipe) : '',
  q: one(sp.q).trim().slice(0, 60),
  unit: Number.isInteger(Number(one(sp.unit))) && Number(one(sp.unit)) > 0 ? Number(one(sp.unit)) : 0,
});

// Satu baris per unit aktif: catatan recom terbaru + jumlah temuan open / closed.
export async function loadRecom({ area = '', st = '', tipe = '', q = '' } = {}) {
  const rows = await db().query(
    `SELECT u.id, u.kode, u.merk, u.perusahaan, u.area, u.is_active,
            l.id AS log_id, l.tipe, l.periode, l.tgl_recom::text AS tgl_recom, l.tgl_lulus::text AS tgl_lulus, l.berlaku_sampai::text AS berlaku_sampai,
            l.status_recom, l.hm::float8 AS hm, l.e_drive::text AS e_drive, l.keterangan,
            COALESCE(d.open_n, 0)::int AS open_n, COALESCE(d.prog_n, 0)::int AS prog_n, COALESCE(d.closed_n, 0)::int AS closed_n,
            (SELECT count(*)::int FROM recom_log x WHERE x.unit_id = u.id) AS riwayat
       FROM recom_unit u
       LEFT JOIN LATERAL (SELECT * FROM recom_log x WHERE x.unit_id = u.id
                           ORDER BY COALESCE(x.tgl_lulus, x.tgl_recom, x.created_at::date) DESC, x.id DESC LIMIT 1) l ON true
       LEFT JOIN LATERAL (SELECT count(*) FILTER (WHERE follow_up = 'OPEN') AS open_n, count(*) FILTER (WHERE follow_up = 'PROGRESS') AS prog_n,
                                 count(*) FILTER (WHERE follow_up = 'CLOSED') AS closed_n FROM recom_dev WHERE log_id = l.id) d ON true
      WHERE u.is_active ORDER BY u.area, u.kode`);
  const today = jakartaToday();
  const all = rows.map((r) => ({ ...r, st: recomStatus(r.log_id ? r.status_recom : 'Belum Recom', r.berlaku_sampai, today) }));
  const kpi = { total: all.length, ok: 0, soon: 0, exp: 0, belum: 0, scrap: 0, mutasi: 0, standby: 0, breakdown: 0, open: 0, closed: 0, prog: 0 };
  const byArea = new Map();
  all.forEach((r) => {
    kpi[r.st.key] += 1; kpi.open += r.open_n; kpi.closed += r.closed_n; kpi.prog += r.prog_n;
    const a = byArea.get(r.area) || { area: r.area, total: 0, ok: 0, soon: 0, exp: 0, belum: 0, scrap: 0, lain: 0, open: 0, prog: 0, closed: 0 };
    a.total += 1; a[['ok', 'soon', 'exp', 'belum', 'scrap'].includes(r.st.key) ? r.st.key : 'lain'] += 1;
    a.open += r.open_n; a.prog += r.prog_n; a.closed += r.closed_n;
    byArea.set(r.area, a);
  });
  const aktif = kpi.total - kpi.scrap - kpi.mutasi;
  kpi.pct = aktif ? Math.round(((kpi.ok + kpi.soon) / aktif) * 1000) / 10 : 0;
  const terms = clean(q).toLowerCase().split(/\s+/).filter(Boolean).slice(0, 5);
  const out = all.filter((r) => (!area || r.area === area) && (!tipe || r.tipe === tipe)
    && (!st || (st === 'masalah' ? ['exp', 'belum'].includes(r.st.key) : r.st.key === st))
    && terms.every((t) => `${r.kode} ${r.merk} ${r.perusahaan} ${r.area} ${r.periode || ''}`.toLowerCase().includes(t)));
  return { rows: out, kpi, areas: [...byArea.values()], today };
}

export async function loadRecomUnit(id) {
  const u = (await db().query('SELECT id, kode, merk, perusahaan, area, is_active FROM recom_unit WHERE id = $1', [id]))[0];
  if (!u) return null;
  const logs = await db().query(
    `SELECT id, tipe, periode, tgl_recom::text AS tgl_recom, tgl_lulus::text AS tgl_lulus, berlaku_sampai::text AS berlaku_sampai, status_recom, hm::float8 AS hm,
            e_drive::text AS e_drive, keterangan FROM recom_log WHERE unit_id = $1 ORDER BY COALESCE(tgl_lulus, tgl_recom, created_at::date) DESC, id DESC`, [id]);
  const devs = logs.length ? await db().query('SELECT id, log_id, deviasi, kode_bahaya, pic, follow_up FROM recom_dev WHERE log_id = ANY($1::bigint[]) ORDER BY id', [logs.map((l) => l.id)]) : [];
  return { unit: u, logs, devs };
}
export { RECOM_STATUS, normStatus };
