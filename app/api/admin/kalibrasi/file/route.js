import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { isUnlockedReq } from '@/lib/guard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX = 4 * 1024 * 1024; // body fungsi serverless sekitar 4,5 sampai 6 MB
const bad = (error, status = 400) => NextResponse.json({ error }, { status });

function sniff(buf) {
  if (buf.subarray(0, 5).toString('latin1') === '%PDF-') return 'application/pdf';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') return 'image/png';
  return '';
}
const EXT = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' };

// Unggah sertifikat kalibrasi (PDF, JPG atau PNG, maksimal 4 MB). Terkunci kata sandi.
export async function POST(req) {
  if (!(await isUnlockedReq(req))) return bad('Terkunci. Buka kunci terlebih dahulu.', 423);
  const buf = Buffer.from(await req.arrayBuffer());
  if (!buf.length) return bad('File kosong.');
  if (buf.length > MAX) return bad('File terlalu besar. Maksimal 4 MB; kecilkan atau pisahkan halaman.', 413);
  const mime = sniff(buf);
  if (!mime) return bad('Format file harus PDF, JPG atau PNG.');
  let name = `sertifikat-kalibrasi.${EXT[mime]}`;
  try { name = decodeURIComponent(req.headers.get('x-filename') || name); } catch {}
  name = name.replace(/[^\w.\- ()]+/g, '_').slice(0, 150) || `sertifikat-kalibrasi.${EXT[mime]}`;
  const rows = await db().query(
    `INSERT INTO kalibrasi_file (filename, mime, size_bytes, data) VALUES ($1, $2, $3, decode($4, 'base64')) RETURNING id`,
    [name, mime, buf.length, buf.toString('base64')]);
  return NextResponse.json({ ok: true, id: Number(rows[0].id), name });
}

// Lihat / unduh sertifikat. Dilindungi login admin lewat middleware.
export async function GET(req) {
  const u = new URL(req.url);
  const id = Number(u.searchParams.get('id'));
  if (!Number.isInteger(id) || id <= 0) return bad('ID tidak valid.');
  const rows = await db().query(`SELECT filename, mime, encode(data, 'base64') AS b64 FROM kalibrasi_file WHERE id = $1`, [id]);
  if (!rows.length) return bad('File tidak ditemukan.', 404);
  const dl = u.searchParams.get('dl') ? 'attachment' : 'inline';
  return new NextResponse(Buffer.from(rows[0].b64, 'base64'), {
    headers: { 'Content-Type': rows[0].mime, 'Content-Disposition': `${dl}; filename="${rows[0].filename}"`, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}
