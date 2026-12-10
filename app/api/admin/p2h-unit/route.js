import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { isUnlockedReq } from '@/lib/guard';
import { matchP2hTemplate, p2hTemplate } from '@/lib/p2hTemplates';
import { cleanText } from '@/lib/validate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const bad = (error, status = 400) => NextResponse.json({ error }, { status });

// Menambah unit P2H: satu unit (kode, jenis, lokasi) atau banyak sekaligus (bulk: satu baris "KODE; jenis; lokasi"). Terkunci kata sandi.
export async function POST(req) {
  if (!(await isUnlockedReq(req))) return bad('Terkunci. Buka kunci terlebih dahulu.', 423);
  const body = await req.json().catch(() => null);
  if (!body) return bad('Data tidak terbaca.');

  const rows = [];
  if (typeof body.bulk === 'string' && body.bulk.trim()) {
    const lines = body.bulk.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 300);
    for (let i = 0; i < lines.length; i++) {
      const [kode, jenis, lokasi = '', ket = ''] = lines[i].split(/[;\t|]/).map((s) => s.trim());
      const tpl = matchP2hTemplate(jenis);
      if (!kode) return bad(`Baris ${i + 1}: kode unit kosong.`);
      if (!tpl) return bad(`Baris ${i + 1}: jenis alat "${jenis || ''}" tidak dikenal.`);
      rows.push({ kode: cleanText(kode, 40), tpl: tpl.key, lokasi: cleanText(lokasi, 80), ket: cleanText(ket, 120) });
    }
  } else {
    const tpl = p2hTemplate(String(body.tpl || ''));
    const kode = cleanText(body.kode, 40);
    if (kode.length < 2) return bad('Kode unit wajib diisi (minimal 2 karakter).');
    if (!tpl) return bad('Pilih jenis alat.');
    rows.push({ kode, tpl: tpl.key, lokasi: cleanText(body.lokasi, 80), ket: cleanText(body.keterangan, 120) });
  }
  if (!rows.length) return bad('Tidak ada data.');

  const sql = db();
  let added = 0;
  const skipped = [];
  for (const r of rows) {
    const ex = await sql`SELECT 1 FROM p2h_unit WHERE is_active AND lower(kode) = ${r.kode.toLowerCase()}`;
    if (ex.length) { skipped.push(r.kode); continue; }
    await sql`INSERT INTO p2h_unit (kode, tpl_key, lokasi, keterangan) VALUES (${r.kode}, ${r.tpl}, ${r.lokasi}, ${r.ket})`;
    added += 1;
  }
  if (!added) return bad(`Kode sudah terdaftar: ${skipped.slice(0, 5).join(', ')}.`, 409);
  return NextResponse.json({ ok: true, added, skipped });
}

// Ubah kode, jenis, lokasi, keterangan, atau aktifkan / nonaktifkan unit. Terkunci kata sandi.
export async function PUT(req) {
  if (!(await isUnlockedReq(req))) return bad('Terkunci. Buka kunci terlebih dahulu.', 423);
  const b = await req.json().catch(() => null);
  const id = Number(b && b.id);
  if (!id) return bad('Unit tidak dikenal.');
  const sql = db();
  const cur = (await sql`SELECT id, kode, tpl_key, lokasi, keterangan, is_active FROM p2h_unit WHERE id = ${id}`)[0];
  if (!cur) return bad('Unit tidak ditemukan.', 404);

  const kode = b.kode == null ? cur.kode : cleanText(b.kode, 40);
  const tpl = b.tpl == null ? cur.tpl_key : String(b.tpl);
  const lokasi = b.lokasi == null ? cur.lokasi : cleanText(b.lokasi, 80);
  const ket = b.keterangan == null ? cur.keterangan : cleanText(b.keterangan, 120);
  const active = b.is_active == null ? cur.is_active : !!b.is_active;
  if (kode.length < 2) return bad('Kode unit wajib diisi.');
  if (!p2hTemplate(tpl)) return bad('Jenis alat tidak dikenal.');
  if (active) {
    const dup = await sql`SELECT 1 FROM p2h_unit WHERE is_active AND lower(kode) = ${kode.toLowerCase()} AND id <> ${id}`;
    if (dup.length) return bad('Kode unit sudah dipakai unit aktif lain.', 409);
  }
  await sql`UPDATE p2h_unit SET kode = ${kode}, tpl_key = ${tpl}, lokasi = ${lokasi}, keterangan = ${ket}, is_active = ${active} WHERE id = ${id}`;
  return NextResponse.json({ ok: true });
}
