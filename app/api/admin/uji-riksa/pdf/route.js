import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { isUnlockedReq } from '@/lib/guard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CHUNK = 3 * 1024 * 1024; // potongan unggah/unduh; body fungsi serverless sekitar 6 MB
const TOTAL = 25 * 1024 * 1024; // batas total satu PDF
const bad = (error, status = 400) => NextResponse.json({ error }, { status });

// Unggah PDF bertahap. Potongan pertama (x-part: 0) membuat file, potongan berikutnya (x-part: n, x-id) disambung.
// File kecil cukup satu kali kirim tanpa header x-part.
export async function POST(req) {
  if (!(await isUnlockedReq(req))) return bad('Terkunci. Buka kunci terlebih dahulu.', 423);
  const buf = Buffer.from(await req.arrayBuffer());
  if (!buf.length) return bad('File kosong.');
  if (buf.length > CHUNK + 1024) return bad('Potongan terlalu besar.', 413);
  const qs = (() => { try { return new URL(req.url).searchParams; } catch { return new URLSearchParams(); } })();
  const part = Number(qs.get('part') || req.headers.get('x-part') || 0);
  if (part > 0) {
    const id = Number(qs.get('id') || req.headers.get('x-id'));
    if (!Number.isInteger(id) || id <= 0) return bad('ID file tidak valid.');
    const rows = await db().query(
      `UPDATE uji_riksa_file SET data = data || decode($2, 'base64'), size_bytes = size_bytes + $3
        WHERE id = $1 AND size_bytes + $3 <= $4 RETURNING id`, [id, buf.toString('base64'), buf.length, TOTAL]);
    if (!rows.length) return bad('Potongan gagal disambung (file tidak ada atau melebihi 25 MB).', 413);
    return NextResponse.json({ ok: true, id });
  }
  if (buf.subarray(0, 5).toString('latin1') !== '%PDF-') return bad('File bukan PDF.');
  let name = 'sertifikat.pdf';
  try { name = decodeURIComponent(req.headers.get('x-filename') || name); } catch {}
  name = name.replace(/[^\w.\- ()]+/g, '_').slice(0, 150) || 'sertifikat.pdf';
  const rows = await db().query(
    `INSERT INTO uji_riksa_file (filename, size_bytes, data) VALUES ($1, $2, decode($3, 'base64')) RETURNING id`,
    [name, buf.length, buf.toString('base64')]);
  return NextResponse.json({ ok: true, id: Number(rows[0].id) });
}

// GET ?id=N&meta=1 -> {size, filename}; GET ?id=N&part=K -> potongan ke-K (0-based); tanpa part -> seluruh file (hanya cocok untuk file kecil).
export async function GET(req) {
  const u = new URL(req.url);
  const id = Number(u.searchParams.get('id'));
  if (!Number.isInteger(id) || id <= 0) return bad('ID tidak valid.');
  if (u.searchParams.get('meta')) {
    const m = await db().query(`SELECT filename, size_bytes FROM uji_riksa_file WHERE id = $1`, [id]);
    if (!m.length) return bad('File tidak ditemukan.', 404);
    return NextResponse.json({ filename: m[0].filename, size: Number(m[0].size_bytes), chunk: CHUNK }, { headers: { 'Cache-Control': 'no-store' } });
  }
  const partQ = u.searchParams.get('part');
  const rows = partQ === null
    ? await db().query(`SELECT filename, encode(data, 'base64') AS b64 FROM uji_riksa_file WHERE id = $1`, [id])
    : await db().query(`SELECT filename, encode(substring(data FROM $2 FOR $3), 'base64') AS b64 FROM uji_riksa_file WHERE id = $1`, [id, Number(partQ) * CHUNK + 1, CHUNK]);
  if (!rows.length) return bad('File tidak ditemukan.', 404);
  const body = Buffer.from(rows[0].b64, 'base64');
  return new NextResponse(body, { headers: { 'Content-Type': partQ === null ? 'application/pdf' : 'application/octet-stream', 'Content-Disposition': `inline; filename="${rows[0].filename}"`, 'Cache-Control': 'private, no-store' } });
}
