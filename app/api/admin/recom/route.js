import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { isUnlockedReq } from '@/lib/guard';
import { isDate } from '@/lib/format';
import { MASA_DEFAULT, RECOM_TIPE, clean, hitungBerlaku, normStatus } from '@/lib/recomShared';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const bad = (error, status = 400) => NextResponse.json({ error }, { status });
const tipeOk = (t) => (RECOM_TIPE.some((x) => x.key === t) ? t : 'recommissioning');
const d = (v) => (isDate(v) ? v : null);
const num = (v) => { const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) && n >= 0 && n < 1e10 ? n : null; };

// act "import": hasil pratinjau Excel (maks 200 unit per kiriman); act "unit": tambah / ubah satu unit; act "log": catat satu recom / commissioning.
export async function POST(req) {
  if (!(await isUnlockedReq(req))) return bad('Terkunci. Buka kunci terlebih dahulu.', 423);
  const body = await req.json().catch(() => null);
  if (!body) return bad('Data tidak terbaca.');

  if (body.act === 'import') {
    const units = Array.isArray(body.units) ? body.units : [];
    if (!units.length) return bad('Tidak ada unit untuk disimpan.');
    if (units.length > 200) return bad('Maksimal 200 unit per kiriman.');
    const tipe = tipeOk(body.tipe);
    const periode = clean(body.periode, 40);
    const bulan = Math.min(Math.max(parseInt(body.bulan, 10) || MASA_DEFAULT, 1), 120);
    const map = new Map();
    units.forEach((u) => {
      const kode = clean(u.kode, 40).toUpperCase();
      if (kode.length < 2) return;
      const status = normStatus(u.status) || (isDate(u.tgl_recom) ? 'Sudah Recom' : 'Belum Recom');
      map.set(kode, {
        kode, merk: clean(u.merk, 80), perusahaan: clean(u.perusahaan, 60), area: clean(u.area, 80),
        hm: num(u.hm), tgl_recom: d(u.tgl_recom), tgl_lulus: d(u.tgl_lulus), status,
        berlaku: hitungBerlaku(status, u.tgl_recom, u.tgl_lulus, bulan) || null, e_drive: d(u.e_drive), ket: clean(u.ket, 300),
        devs: (Array.isArray(u.devs) ? u.devs : []).slice(0, 60).map((v) => ({
          d: clean(v.d, 300), kb: clean(v.kb, 5).toUpperCase(), pic: clean(v.pic, 30).toUpperCase(),
          fu: ['OPEN', 'PROGRESS', 'CLOSED'].includes(String(v.fu).toUpperCase()) ? String(v.fu).toUpperCase() : 'OPEN',
        })).filter((v) => v.d),
      });
    });
    const list = [...map.values()];
    if (!list.length) return bad('Kode unit kosong atau tidak valid.');
    const sql = db();
    const un = await sql.query(
      `INSERT INTO recom_unit (kode, merk, perusahaan, area)
       SELECT x.kode, x.merk, x.perusahaan, x.area FROM jsonb_to_recordset($1::jsonb) AS x(kode text, merk text, perusahaan text, area text)
       ON CONFLICT (upper(kode)) DO UPDATE SET merk = CASE WHEN EXCLUDED.merk <> '' THEN EXCLUDED.merk ELSE recom_unit.merk END,
              perusahaan = CASE WHEN EXCLUDED.perusahaan <> '' THEN EXCLUDED.perusahaan ELSE recom_unit.perusahaan END,
              area = CASE WHEN EXCLUDED.area <> '' THEN EXCLUDED.area ELSE recom_unit.area END, is_active = true
       RETURNING id, upper(kode) AS kode`, [JSON.stringify(list.map(({ kode, merk, perusahaan, area }) => ({ kode, merk, perusahaan, area })))]);
    const idBy = new Map(un.map((r) => [r.kode, Number(r.id)]));
    const logsIn = list.map((u) => ({ unit_id: idBy.get(u.kode), hm: u.hm, tgl_recom: u.tgl_recom, tgl_lulus: u.tgl_lulus, berlaku: u.berlaku, status: u.status, e_drive: u.e_drive, ket: u.ket, kode: u.kode }));
    const lg = await sql.query(
      `INSERT INTO recom_log (unit_id, tipe, periode, tgl_recom, tgl_lulus, berlaku_sampai, status_recom, hm, e_drive, keterangan)
       SELECT x.unit_id, $2::text, $3::text, NULLIF(x.tgl_recom, '')::date, NULLIF(x.tgl_lulus, '')::date, NULLIF(x.berlaku, '')::date, x.status, x.hm, NULLIF(x.e_drive, '')::date, x.ket
         FROM jsonb_to_recordset($1::jsonb) AS x(unit_id bigint, tgl_recom text, tgl_lulus text, berlaku text, status text, hm numeric, e_drive text, ket text)
       ON CONFLICT (unit_id, tipe, periode) DO UPDATE SET tgl_recom = EXCLUDED.tgl_recom, tgl_lulus = EXCLUDED.tgl_lulus, berlaku_sampai = EXCLUDED.berlaku_sampai,
              status_recom = EXCLUDED.status_recom, hm = COALESCE(EXCLUDED.hm, recom_log.hm), e_drive = EXCLUDED.e_drive, keterangan = EXCLUDED.keterangan, updated_at = now()
       RETURNING id, unit_id`, [JSON.stringify(logsIn), tipe, periode]);
    const logBy = new Map(lg.map((r) => [Number(r.unit_id), Number(r.id)]));
    const logIds = lg.map((r) => Number(r.id));
    await sql.query('DELETE FROM recom_dev WHERE log_id = ANY($1::bigint[])', [logIds]);
    const devs = [];
    list.forEach((u) => u.devs.forEach((v) => devs.push({ log_id: logBy.get(idBy.get(u.kode)), deviasi: v.d, kode_bahaya: v.kb, pic: v.pic, follow_up: v.fu })));
    if (devs.length) {
      await sql.query(
        `INSERT INTO recom_dev (log_id, deviasi, kode_bahaya, pic, follow_up)
         SELECT x.log_id, x.deviasi, x.kode_bahaya, x.pic, x.follow_up FROM jsonb_to_recordset($1::jsonb) AS x(log_id bigint, deviasi text, kode_bahaya text, pic text, follow_up text)`,
        [JSON.stringify(devs)]);
    }
    return NextResponse.json({ ok: true, units: list.length, devs: devs.length });
  }

  if (body.act === 'unit') {
    const kode = clean(body.kode, 40).toUpperCase();
    if (kode.length < 2) return bad('Kode unit minimal 2 karakter.');
    const id = Number(body.id) || 0;
    const clash = await db().query('SELECT id FROM recom_unit WHERE upper(kode) = $1 AND id <> $2', [kode, id]);
    if (clash.length) return bad('Kode unit sudah ada.', 409);
    if (id) {
      await db().query('UPDATE recom_unit SET kode=$2, merk=$3, perusahaan=$4, area=$5, is_active=COALESCE($6, is_active) WHERE id=$1',
        [id, kode, clean(body.merk, 80), clean(body.perusahaan, 60), clean(body.area, 80), typeof body.is_active === 'boolean' ? body.is_active : null]);
      return NextResponse.json({ ok: true, id });
    }
    const r = await db().query('INSERT INTO recom_unit (kode, merk, perusahaan, area) VALUES ($1,$2,$3,$4) RETURNING id', [kode, clean(body.merk, 80), clean(body.perusahaan, 60), clean(body.area, 80)]);
    return NextResponse.json({ ok: true, id: Number(r[0].id) });
  }

  if (body.act === 'log') {
    const unitId = Number(body.unit_id);
    if (!Number.isInteger(unitId) || unitId <= 0) return bad('Unit tidak valid.');
    const tipe = tipeOk(body.tipe);
    const periode = clean(body.periode, 40);
    const status = normStatus(body.status_recom);
    if (!status) return bad('Pilih status recom.');
    const tglRecom = d(body.tgl_recom); const tglLulus = d(body.tgl_lulus);
    let berlaku = d(body.berlaku_sampai);
    if (status === 'Sudah Recom') {
      if (!tglRecom && !tglLulus) return bad('Isi tanggal recom atau tanggal lulus untuk status Sudah Recom.');
      if (!berlaku) berlaku = hitungBerlaku(status, tglRecom, tglLulus, MASA_DEFAULT) || null;
      const base = tglLulus || tglRecom;
      if (berlaku && base && berlaku < base) return bad('Berlaku sampai lebih awal dari tanggal recom.');
    } else berlaku = null;
    const r = await db().query(
      `INSERT INTO recom_log (unit_id, tipe, periode, tgl_recom, tgl_lulus, berlaku_sampai, status_recom, hm, e_drive, keterangan)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       ON CONFLICT (unit_id, tipe, periode) DO UPDATE SET tgl_recom=EXCLUDED.tgl_recom, tgl_lulus=EXCLUDED.tgl_lulus, berlaku_sampai=EXCLUDED.berlaku_sampai,
         status_recom=EXCLUDED.status_recom, hm=COALESCE(EXCLUDED.hm, recom_log.hm), e_drive=EXCLUDED.e_drive, keterangan=EXCLUDED.keterangan, updated_at=now()
       RETURNING id`, [unitId, tipe, periode, tglRecom, tglLulus, berlaku, status, num(body.hm), d(body.e_drive), clean(body.keterangan, 300)]);
    return NextResponse.json({ ok: true, id: Number(r[0].id) });
  }
  return bad('Aksi tidak dikenal.');
}
