import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { isUnlockedReq } from '@/lib/guard';
import { normalizeRow, rowErrors, unitKeyOf } from '@/lib/ujiriksa';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const bad = (error, status = 400) => NextResponse.json({ error }, { status });

// Simpan hasil pratinjau (maks 300 baris). Baris dengan unit dan tanggal berlaku yang sama diperbarui, bukan digandakan.
export async function POST(req) {
  if (!(await isUnlockedReq(req))) return bad('Terkunci. Buka kunci terlebih dahulu.', 423);
  const body = await req.json().catch(() => null);
  if (!body || !Array.isArray(body.rows)) return bad('Data tidak terbaca.');
  if (!body.rows.length) return bad('Tidak ada baris untuk disimpan.');
  if (body.rows.length > 300) return bad('Maksimal 300 baris per simpan.');
  const rows = body.rows.map(normalizeRow);
  const errs = [];
  rows.forEach((r, i) => rowErrors(r).forEach((m) => errs.push(`Baris ${i + 1}: ${m}`)));
  if (errs.length) return bad(errs.slice(0, 8).join('. '));

  const sql = db();
  const codes = [...new Set(rows.map((r) => r.kode_unit.toUpperCase()).filter(Boolean))];
  const found = codes.length ? await sql`SELECT id, upper(kode_aset) AS k FROM assets WHERE upper(kode_aset) = ANY(${codes}::text[])` : [];
  const byCode = new Map();
  found.forEach((a) => { if (!byCode.has(a.k)) byCode.set(a.k, a.id); });

  const payload = rows.map((r) => {
    const asset_id = byCode.get(r.kode_unit.toUpperCase()) || null;
    return { ...r, asset_id, unit_key: unitKeyOf({ ...r, asset_id }) };
  });
  // Dua baris dalam satu kiriman dengan kunci sama akan bentrok pada ON CONFLICT; ambil yang terakhir.
  const uniq = new Map();
  payload.forEach((p) => uniq.set(`${p.unit_key}|${p.berlaku_sampai}`, p));

  await sql.query(
    `INSERT INTO uji_riksa (unit_key, asset_id, kode_unit, jenis_alat, merk_type, no_seri, kapasitas, lokasi, no_surat,
                            jenis_pemeriksaan, tanggal_uji, berlaku_sampai, penerbit, catatan, file_id, file_page)
     SELECT x.unit_key, x.asset_id, x.kode_unit, x.jenis_alat, x.merk_type, x.no_seri, x.kapasitas, x.lokasi, x.no_surat,
            x.jenis_pemeriksaan, NULLIF(x.tanggal_uji, '')::date, x.berlaku_sampai::date, x.penerbit, x.catatan, x.file_id, x.file_page
       FROM jsonb_to_recordset($1::jsonb) AS x(unit_key text, asset_id bigint, kode_unit text, jenis_alat text, merk_type text,
            no_seri text, kapasitas text, lokasi text, no_surat text, jenis_pemeriksaan text, tanggal_uji text,
            berlaku_sampai text, penerbit text, catatan text, file_id bigint, file_page int)
     ON CONFLICT (unit_key, berlaku_sampai) DO UPDATE SET
       asset_id = EXCLUDED.asset_id, kode_unit = EXCLUDED.kode_unit, jenis_alat = EXCLUDED.jenis_alat,
       merk_type = EXCLUDED.merk_type, no_seri = EXCLUDED.no_seri, kapasitas = EXCLUDED.kapasitas, lokasi = EXCLUDED.lokasi,
       no_surat = EXCLUDED.no_surat, jenis_pemeriksaan = EXCLUDED.jenis_pemeriksaan, tanggal_uji = EXCLUDED.tanggal_uji,
       penerbit = EXCLUDED.penerbit, catatan = EXCLUDED.catatan,
       file_id = COALESCE(EXCLUDED.file_id, uji_riksa.file_id), file_page = COALESCE(EXCLUDED.file_page, uji_riksa.file_page), updated_at = now()`,
    [JSON.stringify([...uniq.values()])]);
  return NextResponse.json({ ok: true, saved: uniq.size, linked: [...uniq.values()].filter((p) => p.asset_id).length });
}

export async function DELETE(req) {
  if (!(await isUnlockedReq(req))) return bad('Terkunci. Buka kunci terlebih dahulu.', 423);
  const body = await req.json().catch(() => null);
  const id = Number(body && body.id);
  if (!Number.isInteger(id) || id <= 0) return bad('ID tidak valid.');
  await db()`DELETE FROM uji_riksa WHERE id = ${id}`;
  return NextResponse.json({ ok: true });
}

// Ubah satu sertifikat (edit data). File PDF yang sudah terhubung dipertahankan.
export async function PUT(req) {
  if (!(await isUnlockedReq(req))) return bad('Terkunci. Buka kunci terlebih dahulu.', 423);
  const body = await req.json().catch(() => null);
  const id = Number(body && body.id);
  if (!Number.isInteger(id) || id <= 0) return bad('ID tidak valid.');
  const r = normalizeRow(body.row || {});
  const errs = rowErrors(r);
  if (errs.length) return bad(errs.join('. '));
  const sql = db();
  const cur = await sql`SELECT id FROM uji_riksa WHERE id = ${id}`;
  if (!cur[0]) return bad('Data tidak ditemukan.', 404);
  const a = r.kode_unit ? await sql`SELECT id FROM assets WHERE upper(kode_aset) = ${r.kode_unit.toUpperCase()} ORDER BY id LIMIT 1` : [];
  const asset_id = a[0] ? a[0].id : null;
  const unit_key = unitKeyOf({ ...r, asset_id });
  try {
    await sql`
      UPDATE uji_riksa SET unit_key = ${unit_key}, asset_id = ${asset_id}, kode_unit = ${r.kode_unit}, jenis_alat = ${r.jenis_alat},
        merk_type = ${r.merk_type}, no_seri = ${r.no_seri}, kapasitas = ${r.kapasitas}, lokasi = ${r.lokasi}, no_surat = ${r.no_surat},
        jenis_pemeriksaan = ${r.jenis_pemeriksaan}, tanggal_uji = NULLIF(${r.tanggal_uji}, '')::date, berlaku_sampai = ${r.berlaku_sampai}::date,
        penerbit = ${r.penerbit}, catatan = ${r.catatan}, updated_at = now()
      WHERE id = ${id}`;
  } catch (e) {
    if (e && e.code === '23505') return bad('Sudah ada sertifikat untuk unit yang sama dengan tanggal berlaku itu. Ubah tanggalnya atau hapus yang lain.', 409);
    throw e;
  }
  return NextResponse.json({ ok: true, unit_key });
}
