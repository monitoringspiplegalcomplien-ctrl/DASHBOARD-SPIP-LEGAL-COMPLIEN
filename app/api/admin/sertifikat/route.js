import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { isUnlockedReq } from '@/lib/guard';
import { isDate } from '@/lib/format';
import { SERT_BY_KEY, clean, personKey, sertErrors } from '@/lib/sertShared';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Hapus referensi file yang tidak ada (mis. unggahan gagal) supaya data tetap tersimpan tanpa lampiran.
async function dropMissingFiles(rows) {
  const ids = [...new Set(rows.flatMap((r) => [r.file_id, r.foto_id]).filter(Boolean))];
  if (!ids.length) return;
  const have = await db().query('SELECT id FROM sertifikat_file WHERE id = ANY($1::bigint[])', [ids]);
  const ok = new Set(have.map((x) => Number(x.id)));
  rows.forEach((r) => { if (r.file_id && !ok.has(r.file_id)) { r.file_id = null; r.file_page = null; } if (r.foto_id && !ok.has(r.foto_id)) r.foto_id = null; });
}

const bad = (error, status = 400) => NextResponse.json({ error }, { status });

function norm(r) {
  const o = {
    nama: clean(r.nama, 100), nrp: clean(r.nrp, 30), jabatan: clean(r.jabatan, 80), jenis_key: clean(r.jenis_key, 40),
    bidang: clean(r.bidang, 120), no_sertifikat: clean(r.no_sertifikat, 80), penerbit: clean(r.penerbit, 120),
    tgl_terbit: isDate(r.tgl_terbit) ? r.tgl_terbit : '', berlaku_sampai: isDate(r.berlaku_sampai) ? r.berlaku_sampai : '',
    catatan: clean(r.catatan, 300),
    file_id: Number.isInteger(Number(r.file_id)) && Number(r.file_id) > 0 ? Number(r.file_id) : null,
    file_page: Number.isInteger(Number(r.file_page)) && Number(r.file_page) > 0 ? Number(r.file_page) : null,
    foto_id: Number.isInteger(Number(r.foto_id)) && Number(r.foto_id) > 0 ? Number(r.foto_id) : null,
  };
  o.person_key = personKey(o.nama);
  return o;
}

// Simpan hasil pratinjau (maks 300 baris). Baris dengan orang, jenis, bidang, dan tanggal berlaku yang sama diperbarui.
export async function POST(req) {
  if (!(await isUnlockedReq(req))) return bad('Terkunci. Buka kunci terlebih dahulu.', 423);
  const body = await req.json().catch(() => null);
  if (!body || !Array.isArray(body.rows)) return bad('Data tidak terbaca.');
  if (!body.rows.length) return bad('Tidak ada baris untuk disimpan.');
  if (body.rows.length > 300) return bad('Maksimal 300 baris per simpan.');
  const rows = body.rows.map(norm);
  const errs = [];
  rows.forEach((r, i) => sertErrors(r).forEach((m) => errs.push(`Baris ${i + 1}: ${m}`)));
  if (errs.length) return bad(errs.slice(0, 8).join('. '));
  await dropMissingFiles(rows);
  const uniq = new Map();
  rows.forEach((r) => uniq.set(`${r.person_key}|${r.jenis_key}|${r.bidang}|${r.berlaku_sampai}`, r));
  await db().query(
    `INSERT INTO sertifikat_ahli (person_key, nama, nrp, jabatan, jenis_key, bidang, no_sertifikat, penerbit, tgl_terbit, berlaku_sampai, catatan, file_id, file_page, foto_id)
     SELECT x.person_key, x.nama, x.nrp, x.jabatan, x.jenis_key, x.bidang, x.no_sertifikat, x.penerbit, NULLIF(x.tgl_terbit, '')::date, x.berlaku_sampai::date, x.catatan, x.file_id, x.file_page, x.foto_id
       FROM jsonb_to_recordset($1::jsonb) AS x(person_key text, nama text, nrp text, jabatan text, jenis_key text, bidang text, no_sertifikat text,
            penerbit text, tgl_terbit text, berlaku_sampai text, catatan text, file_id bigint, file_page int, foto_id bigint)
     ON CONFLICT (person_key, jenis_key, bidang, berlaku_sampai) DO UPDATE SET
       nama = EXCLUDED.nama, nrp = EXCLUDED.nrp, jabatan = EXCLUDED.jabatan, no_sertifikat = EXCLUDED.no_sertifikat, penerbit = EXCLUDED.penerbit,
       tgl_terbit = EXCLUDED.tgl_terbit, catatan = EXCLUDED.catatan,
       file_id = COALESCE(EXCLUDED.file_id, sertifikat_ahli.file_id), file_page = COALESCE(EXCLUDED.file_page, sertifikat_ahli.file_page), foto_id = COALESCE(EXCLUDED.foto_id, sertifikat_ahli.foto_id), updated_at = now()`,
    [JSON.stringify([...uniq.values()])]);
  return NextResponse.json({ ok: true, saved: uniq.size });
}

// Ubah satu sertifikat.
export async function PUT(req) {
  if (!(await isUnlockedReq(req))) return bad('Terkunci. Buka kunci terlebih dahulu.', 423);
  const body = await req.json().catch(() => null);
  const id = Number(body && body.id);
  if (!Number.isInteger(id) || id <= 0) return bad('ID tidak valid.');
  const r = norm(body);
  const e = sertErrors(r);
  if (e.length) return bad(e.join('. '));
  await dropMissingFiles([r]);
  const dup = await db().query(
    `SELECT 1 FROM sertifikat_ahli WHERE person_key = $1 AND jenis_key = $2 AND bidang = $3 AND berlaku_sampai = $4 AND id <> $5`,
    [r.person_key, r.jenis_key, r.bidang, r.berlaku_sampai, id]);
  if (dup.length) return bad('Sertifikat yang sama (orang, jenis, bidang, dan tanggal berlaku) sudah ada.', 409);
  const res = await db().query(
    `UPDATE sertifikat_ahli SET person_key=$2, nama=$3, nrp=$4, jabatan=$5, jenis_key=$6, bidang=$7, no_sertifikat=$8, penerbit=$9,
            tgl_terbit=NULLIF($10,'')::date, berlaku_sampai=$11::date, catatan=$12, file_id=COALESCE($13, file_id), file_page=COALESCE($14, file_page), foto_id=COALESCE($15, foto_id), updated_at=now()
      WHERE id=$1 RETURNING id`,
    [id, r.person_key, r.nama, r.nrp, r.jabatan, r.jenis_key, r.bidang, r.no_sertifikat, r.penerbit, r.tgl_terbit, r.berlaku_sampai, r.catatan, r.file_id, r.file_page, r.foto_id]);
  if (!res.length) return bad('Sertifikat tidak ditemukan.', 404);
  return NextResponse.json({ ok: true });
}

export async function PATCH(req) {
  if (!(await isUnlockedReq(req))) return bad('Terkunci. Buka kunci terlebih dahulu.', 423);
  const body = await req.json().catch(() => null);
  const id = Number(body && body.id);
  const foto = Number(body && body.foto_id);
  if (!Number.isInteger(id) || id <= 0 || !Number.isInteger(foto) || foto <= 0) return bad('Data tidak valid.');
  const ok = await db().query('SELECT 1 FROM sertifikat_file WHERE id = $1', [foto]);
  if (!ok.length) return bad('File foto tidak ditemukan.', 404);
  const res = await db().query('UPDATE sertifikat_ahli SET foto_id = $2, updated_at = now() WHERE id = $1 RETURNING id', [id, foto]);
  if (!res.length) return bad('Data tidak ditemukan.', 404);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req) {
  if (!(await isUnlockedReq(req))) return bad('Terkunci. Buka kunci terlebih dahulu.', 423);
  const body = await req.json().catch(() => null);
  const id = Number(body && body.id);
  if (!Number.isInteger(id) || id <= 0) return bad('ID tidak valid.');
  await db().query('DELETE FROM sertifikat_ahli WHERE id = $1', [id]);
  return NextResponse.json({ ok: true });
}
