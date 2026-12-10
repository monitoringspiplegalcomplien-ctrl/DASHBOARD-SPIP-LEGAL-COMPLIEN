import { db } from './db';
import { jakartaToday } from './format';
import { SERT_BY_KEY, clean, sertStatus } from './sertShared';

const one = (v) => (Array.isArray(v) ? v[0] : v) || '';
export const sertParams = (sp = {}) => ({
  st: ['ok', 'soon', 'exp', 'old'].includes(one(sp.st)) ? one(sp.st) : '',
  j: SERT_BY_KEY[one(sp.j)] ? one(sp.j) : '',
  q: one(sp.q).trim().slice(0, 60),
  v: ['sio', 'permit'].includes(one(sp.v)) ? 'sio' : 'sert',
});

// Semua sertifikat. Per orang + jenis + bidang, yang berlaku_sampai terbaru berstatus terkini; yang lama ditandai "Diperbarui" (old).
// SIO (Surat Izin Operator) dan izin internal dicatat sendiri; yang lain adalah sertifikat. SIO hanya sah bila pemegangnya sudah punya sertifikat.
export const SIO_KEYS = ['lisensi-k3-angkat', 'lisensi-k3-lain', 'internal'];
export async function loadSertifikat({ st = '', j = '', q = '', v = 'sert', all = false } = {}) {
  const rows = await db().query(
    `SELECT id, person_key, nama, nrp, jabatan, jenis_key, bidang, no_sertifikat, penerbit, tgl_terbit::text AS tgl_terbit,
            berlaku_sampai::text AS berlaku_sampai, catatan, file_id, file_page, foto_id,
            (row_number() OVER (PARTITION BY person_key, jenis_key, bidang ORDER BY berlaku_sampai DESC, id DESC)) AS rn
       FROM sertifikat_ahli ORDER BY berlaku_sampai ASC, nama`);
  const today = jakartaToday();
  // Pas foto per orang: pakai foto terbaru dari data mana pun milik orang itu.
  const fotoBy = new Map();
  [...rows].sort((a, b) => Number(b.id) - Number(a.id)).forEach((r) => { if (r.foto_id && !fotoBy.has(r.person_key)) fotoBy.set(r.person_key, Number(r.foto_id)); });
  const isSio = (r) => SIO_KEYS.includes(r.jenis_key);
  const inGroup = (r) => (v === 'all' ? true : v === 'sio' ? isSio(r) : !isSio(r));
  // Orang yang sudah punya sertifikat (bukan SIO) yang masih berlaku
  const punyaSert = new Set(rows.filter((r) => Number(r.rn) === 1 && !isSio(r) && sertStatus(r.berlaku_sampai, today).key !== 'exp').map((r) => r.person_key));
  // SIO terkini milik tiap orang (untuk kolom SIO pada tabel sertifikat)
  const sioBy = new Map();
  rows.filter((r) => isSio(r) && Number(r.rn) === 1).forEach((r) => {
    const a = sioBy.get(r.person_key) || [];
    a.push({ id: Number(r.id), jenis_key: r.jenis_key, bidang: r.bidang, berlaku_sampai: r.berlaku_sampai, st: sertStatus(r.berlaku_sampai, today) });
    sioBy.set(r.person_key, a);
  });
  const list = rows.filter(inGroup).map((r) => ({ ...r, rn: Number(r.rn), latest: Number(r.rn) === 1, sio: sioBy.get(r.person_key) || [], ada_sert: punyaSert.has(r.person_key), foto_id: r.foto_id ? Number(r.foto_id) : fotoBy.get(r.person_key) || null, st: Number(r.rn) === 1 ? sertStatus(r.berlaku_sampai, today) : { key: 'old', label: 'Diperbarui', days: null } }));
  const kpi = { total: 0, ok: 0, soon: 0, exp: 0, orang: 0, orangExp: 0, tanpaSert: 0 };
  const people = new Set(); const peopleExp = new Set();
  list.filter((r) => r.latest).forEach((r) => {
    kpi.total += 1; kpi[r.st.key] += 1; people.add(r.person_key);
    if (r.st.key === 'exp') peopleExp.add(r.person_key);
    if (v === 'sio' && !r.ada_sert) kpi.tanpaSert += 1;
  });
  kpi.orang = people.size; kpi.orangExp = peopleExp.size;
  const terms = clean(q).toLowerCase().split(/\s+/).filter(Boolean).slice(0, 5);
  let out = list.filter((r) => (!j || r.jenis_key === j) && (!st || r.st.key === st)
    && terms.every((t) => `${r.nama} ${r.jabatan} ${r.bidang} ${r.no_sertifikat} ${r.penerbit}`.toLowerCase().includes(t)));
  if (!st && !all) out = out.filter((r) => r.latest || terms.length || j);
  const nSio = rows.filter((r) => isSio(r) && Number(r.rn) === 1).length;
  const nSert = rows.filter((r) => !isSio(r) && Number(r.rn) === 1).length;
  return { rows: out, kpi, nSio, nSert, today, history: list.length - kpi.total };
}

export async function loadSertById(id) {
  const rows = await db().query(
    `SELECT id, nama, nrp, jabatan, jenis_key, bidang, no_sertifikat, penerbit, tgl_terbit::text AS tgl_terbit,
            berlaku_sampai::text AS berlaku_sampai, catatan, file_id, file_page, foto_id FROM sertifikat_ahli WHERE id = $1`, [id]);
  return rows[0] || null;
}
