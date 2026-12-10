import { db } from './db';
import { statusOf, clean } from './ujiShared';
import { jakartaToday } from './format';

export * from './ujiShared';

export async function loadLatest({ st = '', q = '', jenis = '' } = {}) {
  const conds = [];
  const params = [];
  const add = (s, v) => {
    params.push(v);
    conds.push(s.replace('?', `$${params.length}`));
  };
  if (jenis) add('u.jenis_alat = ?', jenis);
  clean(q).toLowerCase().split(/\s+/).filter(Boolean).slice(0, 5)
    .forEach((t) => add("lower(u.kode_unit || ' ' || u.jenis_alat || ' ' || u.merk_type || ' ' || u.no_seri || ' ' || u.no_surat || ' ' || u.lokasi) LIKE ?", `%${t}%`));
  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
  const rows = await db().query(
    `SELECT * FROM (
       SELECT DISTINCT ON (u.unit_key) u.id, u.unit_key, u.kode_unit, u.jenis_alat, u.merk_type, u.no_seri, u.kapasitas, u.lokasi,
              u.no_surat, u.jenis_pemeriksaan, u.tanggal_uji::text AS tanggal_uji, u.berlaku_sampai::text AS berlaku_sampai,
              u.penerbit, u.catatan, u.file_id, u.file_page, a.slug,
              (SELECT COUNT(*)::int FROM uji_riksa x WHERE x.unit_key = u.unit_key) AS riwayat
         FROM uji_riksa u LEFT JOIN assets a ON a.id = u.asset_id
         ${where}
        ORDER BY u.unit_key, u.berlaku_sampai DESC, u.id DESC
     ) t ORDER BY t.berlaku_sampai ASC, t.kode_unit`, params);
  const today = jakartaToday();
  let out = rows.map((r) => ({ ...r, st: statusOf(r.berlaku_sampai, today) }));
  if (st) out = out.filter((r) => r.st.key === st);
  return out;
}

export async function loadAllLatestCounts() {
  const rows = await db().query(
    `SELECT DISTINCT ON (unit_key) berlaku_sampai::text AS b FROM uji_riksa ORDER BY unit_key, berlaku_sampai DESC`);
  const today = jakartaToday();
  const c = { ok: 0, soon: 0, exp: 0, total: rows.length };
  rows.forEach((r) => { c[statusOf(r.b, today).key] += 1; });
  return c;
}

export async function loadHistory({ assetId = null, unitKey = '', unitKeys = [] } = {}) {
  const keys = [...new Set([unitKey, ...unitKeys].filter(Boolean))];
  const rows = await db().query(
    `SELECT id, unit_key, kode_unit, jenis_alat, merk_type, no_seri, kapasitas, lokasi, no_surat, jenis_pemeriksaan,
            tanggal_uji::text AS tanggal_uji, berlaku_sampai::text AS berlaku_sampai, penerbit, catatan, file_id, file_page
       FROM uji_riksa WHERE ($1::bigint IS NOT NULL AND asset_id = $1) OR unit_key = ANY($2::text[])
      ORDER BY berlaku_sampai DESC, id DESC`, [assetId, keys]);
  return rows;
}

export async function loadJenisOptions() {
  const rows = await db()`SELECT DISTINCT jenis_alat FROM uji_riksa WHERE jenis_alat <> '' ORDER BY 1`;
  return rows.map((r) => r.jenis_alat);
}
