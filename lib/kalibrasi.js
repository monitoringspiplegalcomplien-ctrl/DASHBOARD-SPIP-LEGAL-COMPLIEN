import { db } from './db';
import { jakartaToday } from './format';
import { KAL_BY_KEY, kalStatus } from './kalibrasiShared';

const one = (v) => (Array.isArray(v) ? v[0] : v) || '';

export const kalParams = (sp = {}) => ({
  j: KAL_BY_KEY[one(sp.j)] ? one(sp.j) : '',
  st: ['ok', 'soon', 'exp', 'belum', 'masalah'].includes(one(sp.st)) ? one(sp.st) : '',
  q: one(sp.q).trim().slice(0, 60),
});

// Semua alat aktif beserta kalibrasi terakhir (berlaku_sampai terbaru) dan statusnya.
export async function loadKalibrasi({ j = '', st = '', q = '', ids = null } = {}) {
  const params = [];
  const cond = ['a.is_active'];
  if (j) { params.push(j); cond.push(`a.jenis_key = $${params.length}`); }
  if (ids && ids.length) { params.push(ids); cond.push(`a.id = ANY($${params.length}::bigint[])`); }
  String(q).toLowerCase().split(/\s+/).filter(Boolean).slice(0, 5).forEach((t) => {
    params.push(`%${t}%`);
    cond.push(`lower(a.kode || ' ' || a.merk || ' ' || a.no_seri || ' ' || a.lokasi || ' ' || a.keterangan || ' ' || COALESCE(l.no_sertifikat, '') || ' ' || COALESCE(l.lembaga, '')) LIKE $${params.length}`);
  });
  const rows = await db().query(
    `SELECT a.id, a.kode, a.jenis_key, a.merk, a.no_seri, a.lokasi, a.keterangan,
            l.id AS log_id, l.tgl_kalibrasi::text AS tgl, l.berlaku_sampai::text AS berlaku, l.lembaga, l.no_sertifikat, l.catatan, l.file_id,
            (SELECT count(*)::int FROM kalibrasi_log x WHERE x.alat_id = a.id) AS riwayat
       FROM kalibrasi_alat a
       LEFT JOIN LATERAL (SELECT * FROM kalibrasi_log x WHERE x.alat_id = a.id ORDER BY x.berlaku_sampai DESC, x.id DESC LIMIT 1) l ON true
      WHERE ${cond.join(' AND ')}
      ORDER BY a.jenis_key, a.kode`, params);
  const today = jakartaToday();
  let out = rows.map((r) => ({ ...r, jenis: KAL_BY_KEY[r.jenis_key] ? KAL_BY_KEY[r.jenis_key].name : r.jenis_key, bulan: KAL_BY_KEY[r.jenis_key] ? KAL_BY_KEY[r.jenis_key].bulan : null, st: kalStatus(r.berlaku, today) }));
  const kpi = { total: out.length, ok: 0, soon: 0, exp: 0, belum: 0 };
  out.forEach((r) => { kpi[r.st.key] += 1; });
  kpi.layak = kpi.ok + kpi.soon;
  kpi.pct = kpi.total ? Math.round((kpi.layak / kpi.total) * 100) : 0;
  if (st === 'masalah') out = out.filter((r) => r.st.key === 'exp' || r.st.key === 'belum');
  else if (st) out = out.filter((r) => r.st.key === st);
  return { rows: out, kpi, today };
}

export async function loadKalLogs(alatId) {
  return db().query(
    `SELECT id, tgl_kalibrasi::text AS tgl, berlaku_sampai::text AS berlaku, lembaga, no_sertifikat, catatan, file_id,
            to_char(created_at AT TIME ZONE 'Asia/Jakarta', 'DD/MM/YYYY HH24:MI') AS dicatat
       FROM kalibrasi_log WHERE alat_id = $1 ORDER BY berlaku_sampai DESC, id DESC`, [alatId]);
}
