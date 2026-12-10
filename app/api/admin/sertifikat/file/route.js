import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { isUnlockedReq } from '@/lib/guard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CHUNK = 3 * 1024 * 1024; // potongan unggah/unduh; body fungsi serverless sekitar 4,5 sampai 6 MB
const TOTAL = 25 * 1024 * 1024;
const bad = (error, status = 400) => NextResponse.json({ error }, { status });
const EXT = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' };

function sniff(buf) {
  if (buf.subarray(0, 5).toString('latin1') === '%PDF-') return 'application/pdf';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') return 'image/png';
  return '';
}

// Unggah bertahap (PDF, JPG, PNG hingga 25 MB). Potongan pertama membuat file; potongan berikutnya (x-part, x-id) disambung.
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
      `UPDATE sertifikat_file SET data = data || decode($2, 'base64'), size_bytes = size_bytes + $3
        WHERE id = $1 AND size_bytes + $3 <= $4 RETURNING id`, [id, buf.toString('base64'), buf.length, TOTAL]);
    if (!rows.length) return bad('Potongan gagal disambung (file tidak ada atau melebihi 25 MB).', 413);
    return NextResponse.json({ ok: true, id });
  }
  const mime = sniff(buf);
  if (!mime) return bad('Format file harus PDF, JPG atau PNG.');
  let name = `sertifikat.${EXT[mime]}`;
  try { name = decodeURIComponent(req.headers.get('x-filename') || name); } catch {}
  name = name.replace(/[^\w.\- ()]+/g, '_').slice(0, 150) || `sertifikat.${EXT[mime]}`;
  const rows = await db().query(
    `INSERT INTO sertifikat_file (filename, mime, size_bytes, data) VALUES ($1, $2, $3, decode($4, 'base64')) RETURNING id`,
    [name, mime, buf.length, buf.toString('base64')]);
  return NextResponse.json({ ok: true, id: Number(rows[0].id) });
}

// GET ?id=N&meta=1 -> {size, mime, chunk}; GET ?id=N&part=K -> potongan ke-K (0-based).
export async function GET(req) {
  const u = new URL(req.url);
  const id = Number(u.searchParams.get('id'));
  if (!Number.isInteger(id) || id <= 0) return bad('ID tidak valid.');
  if (u.searchParams.get('meta')) {
    const m = await db().query('SELECT filename, mime, size_bytes FROM sertifikat_file WHERE id = $1', [id]);
    if (!m.length) return bad('File tidak ditemukan.', 404);
    return NextResponse.json({ filename: m[0].filename, mime: m[0].mime, size: Number(m[0].size_bytes), chunk: CHUNK }, { headers: { 'Cache-Control': 'no-store' } });
  }
  // ?view=1: tampilkan file utuh langsung (dipakai pratinjau di dalam aplikasi). File tidak berubah per id, jadi boleh di-cache sebentar.
  if (u.searchParams.get('view')) {
    const v = await db().query('SELECT filename, mime, size_bytes, data FROM sertifikat_file WHERE id = $1', [id]);
    if (!v.length) return bad('File tidak ditemukan.', 404);
    const data = Buffer.from(v[0].data);
    if (!data.length || sniff(data) !== v[0].mime) return bad('Isi file rusak atau tidak lengkap. Upload ulang lewat Edit.', 422);
    const fn = encodeURIComponent(v[0].filename || `sertifikat.${EXT[v[0].mime] || 'pdf'}`);
    return new NextResponse(data, { headers: { 'Content-Type': v[0].mime, 'Content-Disposition': `inline; filename*=UTF-8''${fn}`, 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff' } });
  }
  const part = Number(u.searchParams.get('part') || 0);
  const rows = await db().query(
    `SELECT encode(substring(data FROM $2 FOR $3), 'base64') AS b64 FROM sertifikat_file WHERE id = $1`, [id, part * CHUNK + 1, CHUNK]);
  if (!rows.length) return bad('File tidak ditemukan.', 404);
  return new NextResponse(Buffer.from(rows[0].b64, 'base64'), { headers: { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });
}
