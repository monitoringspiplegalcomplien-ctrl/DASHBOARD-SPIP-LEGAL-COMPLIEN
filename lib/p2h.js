import { db } from './db';
import { diffDays, jakartaToday } from './format';
import { P2H_BY_KEY, p2hKeysForTerm } from './p2hTemplates';

const one = (v) => (Array.isArray(v) ? v[0] : v) || '';

export const p2hParams = (sp = {}) => ({
  tgl: /^\d{4}-\d{2}-\d{2}$/.test(one(sp.tgl)) ? one(sp.tgl) : '',
  j: P2H_BY_KEY[one(sp.j)] ? one(sp.j) : '',
  h: ['layak', 'catatan', 'tidak_layak', 'belum'].includes(one(sp.h)) ? one(sp.h) : '',
  q: one(sp.q).trim().slice(0, 60),
  unit: /^[a-z0-9]{6,24}$/.test(one(sp.unit)) ? one(sp.unit) : '',
});

// Syarat cari satu kata: cocok ke kode, lokasi, keterangan, (opsional) operator, atau nama jenis alat.
function termCond(params, t, expr) {
  params.push(`%${t}%`);
  const a = `lower(${expr}) LIKE $${params.length}`;
  const keys = p2hKeysForTerm(t);
  if (!keys.length) return a;
  params.push(keys);
  return `(${a} OR u.tpl_key = ANY($${params.length}::text[]))`;
}
export { termCond };

export const tplName = (key) => (P2H_BY_KEY[key] ? P2H_BY_KEY[key].name : key);

// Papan status: semua unit aktif beserta P2H terakhir pada tanggal yang dipilih.
export async function loadBoard({ tgl, j = '', h = '', q = '' }) {
  const params = [tgl];
  const cond = ['u.is_active'];
  if (j) { params.push(j); cond.push(`u.tpl_key = $${params.length}`); }
  q.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 5).forEach((t) => cond.push(termCond(params, t, "u.kode || ' ' || u.lokasi || ' ' || u.keterangan")));
  const rows = await db().query(
    `SELECT u.id, u.slug, u.kode, u.tpl_key, u.lokasi, u.keterangan,
            l.id AS lid, l.shift, l.nama, l.nrp, l.status, l.meter,
            to_char(l.created_at AT TIME ZONE 'Asia/Jakarta', 'HH24:MI') AS jam,
            (SELECT count(*)::int FROM jsonb_array_elements(l.items) e WHERE e->>'r' = 'bad') AS rusak,
            (SELECT count(*)::int FROM p2h_log x WHERE x.unit_id = u.id AND x.tanggal = $1::date) AS kali
       FROM p2h_unit u
       LEFT JOIN LATERAL (
         SELECT * FROM p2h_log x WHERE x.unit_id = u.id AND x.tanggal = $1::date ORDER BY x.created_at DESC LIMIT 1
       ) l ON true
      WHERE ${cond.join(' AND ')}
      ORDER BY u.tpl_key, u.kode`,
    params
  );
  const all = rows.map((r) => ({ ...r, status: r.status || 'belum' }));
  const kpi = {
    total: all.length,
    sudah: all.filter((r) => r.status !== 'belum').length,
    belum: all.filter((r) => r.status === 'belum').length,
    layak: all.filter((r) => r.status === 'layak').length,
    catatan: all.filter((r) => r.status === 'catatan').length,
    tidak: all.filter((r) => r.status === 'tidak_layak').length,
  };
  return { rows: h ? all.filter((r) => r.status === h) : all, kpi };
}

// Riwayat pengiriman P2H (terbaru dulu).
export async function loadHistory({ tgl = '', j = '', h = '', q = '', unit = '', limit = 100 }) {
  const params = [];
  const cond = ['u.is_active'];
  if (tgl) { params.push(tgl); cond.push(`l.tanggal = $${params.length}::date`); }
  if (j) { params.push(j); cond.push(`u.tpl_key = $${params.length}`); }
  if (h && h !== 'belum') { params.push(h); cond.push(`l.status = $${params.length}`); }
  if (unit) { params.push(unit); cond.push(`u.slug = $${params.length}`); }
  q.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 5).forEach((t) => cond.push(termCond(params, t, "u.kode || ' ' || u.lokasi || ' ' || l.nama || ' ' || l.nrp")));
  return db().query(
    `SELECT l.id, l.tanggal::text AS tgl, l.shift, l.nama, l.nrp, l.status, l.meter, l.catatan,
            to_char(l.created_at AT TIME ZONE 'Asia/Jakarta', 'HH24:MI') AS jam,
            u.slug, u.kode, u.tpl_key, u.lokasi,
            (SELECT count(*)::int FROM jsonb_array_elements(l.items) e WHERE e->>'r' = 'bad') AS rusak
       FROM p2h_log l JOIN p2h_unit u ON u.id = l.unit_id
      WHERE ${cond.join(' AND ')}
      ORDER BY l.tanggal DESC, l.created_at DESC
      LIMIT ${Number(limit) || 100}`,
    params
  );
}

// Temuan P2H: poin berstatus Rusak. Status menunggu / progres / closing dari p2h_finding_log.
export async function loadP2hTemuan({ j = '', st = '', q = '', start = '', end = '' }) {
  const params = [start || '1900-01-01', end || '2999-12-31'];
  const cond = ['u.is_active'];
  if (j) { params.push(j); cond.push(`u.tpl_key = $${params.length}`); }
  const rows = await db().query(
    `SELECT l.tanggal::text AS tgl, l.shift, l.nama AS pemeriksa, l.nrp,
            (l.id::text || ':' || (x.n - 1)::text) AS fid, u.id AS uid, u.slug, u.kode, u.tpl_key, u.lokasi,
            x.e->>'t' AS poin, COALESCE(x.e->>'n', '') AS ket, COALESCE((x.e->>'k')::boolean, false) AS kritis
       FROM p2h_log l
       JOIN p2h_unit u ON u.id = l.unit_id
      CROSS JOIN LATERAL jsonb_array_elements(l.items) WITH ORDINALITY AS x(e, n)
      WHERE x.e->>'r' = 'bad' AND l.tanggal BETWEEN $1::date AND $2::date AND ${cond.join(' AND ')}
      ORDER BY l.tanggal DESC, l.id DESC
      LIMIT 5000`,
    params
  );
  const fids = rows.map((r) => r.fid);
  const logRows = fids.length
    ? await db().query('SELECT id, fid, status, logged_on::text AS tgl, nrp, name, note FROM p2h_finding_log WHERE fid = ANY($1::text[]) ORDER BY logged_on, id', [fids])
    : [];
  const logsOf = new Map();
  logRows.forEach((l) => { if (!logsOf.has(l.fid)) logsOf.set(l.fid, []); logsOf.get(l.fid).push(l); });
  const today = jakartaToday();
  let list = rows.map((r) => {
    const logs = logsOf.get(r.fid) || [];
    const prog = logs.find((l) => l.status === 'progres');
    const clos = [...logs].reverse().find((l) => l.status === 'closing');
    const closed = !!clos;
    const status = closed ? 'closing' : prog ? 'progres' : 'menunggu';
    const progDate = prog ? prog.tgl : '';
    const closeDate = clos ? clos.tgl : '';
    return {
      ...r,
      item: tplName(r.tpl_key),
      logs,
      status,
      selesai: closed,
      tgl_progres: progDate,
      tgl_closing: closeDate,
      lt_progres: progDate ? diffDays(r.tgl, progDate) : null,
      lt_closing: progDate && closeDate ? diffDays(progDate, closeDate) : null,
      lt_total: closeDate ? diffDays(r.tgl, closeDate) : null,
      umur: closed ? null : diffDays(r.tgl, today),
    };
  });
  if (st === 'menunggu') list = list.filter((r) => r.status === 'menunggu');
  if (st === 'progres') list = list.filter((r) => r.status === 'progres');
  if (st === 'selesai') list = list.filter((r) => r.status === 'closing');
  if (st === 'terbuka') list = list.filter((r) => r.status !== 'closing');
  if (st === 'kritis') list = list.filter((r) => r.status !== 'closing' && r.kritis);
  const needle = String(q || '').trim().toLowerCase();
  if (needle) list = list.filter((r) => `${r.pemeriksa} ${r.nrp} ${r.kode} ${r.item} ${r.lokasi} ${r.poin} ${r.ket}`.toLowerCase().includes(needle));

  const avg = (arr) => (arr.length ? Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 10) / 10 : null);
  const nums = (key) => list.map((r) => r[key]).filter((v) => v != null);
  const norm = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const m = new Map();
  list.forEach((r) => {
    const k = norm(r.poin) + '|' + r.tpl_key;
    if (!m.has(k)) m.set(k, { label: r.poin, item: r.item, jumlah: 0, unit: new Set(), terbuka: 0, terakhir: '' });
    const g = m.get(k);
    g.jumlah += 1;
    g.unit.add(r.slug);
    if (!r.selesai) g.terbuka += 1;
    if (r.tgl > g.terakhir) g.terakhir = r.tgl;
  });
  const poinRank = Array.from(m.values()).map((g) => ({ ...g, unit: g.unit.size }))
    .sort((a, b) => b.jumlah - a.jumlah || b.unit - a.unit || a.label.localeCompare(b.label, 'id'))
    .slice(0, 10).map((g, i) => ({ ...g, rank: i + 1 }));

  return {
    detail: list,
    poinRank,
    total: list.length,
    unitCount: new Set(list.map((r) => r.slug)).size,
    menunggu: list.filter((r) => r.status === 'menunggu').length,
    progres: list.filter((r) => r.status === 'progres').length,
    closing: list.filter((r) => r.status === 'closing').length,
    terbuka: list.filter((r) => r.status !== 'closing').length,
    kritisTerbuka: list.filter((r) => r.status !== 'closing' && r.kritis).length,
    lead: { progres: avg(nums('lt_progres')), closing: avg(nums('lt_closing')), total: avg(nums('lt_total')), umur: avg(nums('umur')) },
  };
}
