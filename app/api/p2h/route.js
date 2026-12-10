import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { P2H_SHIFT, p2hStatus, p2hTemplate } from '@/lib/p2hTemplates';
import { addDays, isDate, jakartaToday } from '@/lib/format';
import { NRP_RE, SLUG_RE, cleanNrp, cleanText } from '@/lib/validate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const bad = (error, status = 400) => NextResponse.json({ error }, { status });

// Mencari unit dari kode (untuk kolom "ketik kode unit" di halaman scan).
export async function GET(req) {
  const kode = cleanText(new URL(req.url).searchParams.get('kode'), 40);
  if (kode.length < 2) return bad('Ketik kode unit.');
  const rows = await db()`SELECT slug FROM p2h_unit WHERE is_active AND lower(kode) = ${kode.toLowerCase()} LIMIT 1`;
  if (!rows[0]) return bad('Kode unit tidak ditemukan. Periksa penulisan atau scan QR di unit.', 404);
  return NextResponse.json({ slug: rows[0].slug });
}

// Menyimpan hasil P2H satu unit oleh operator (tanpa login, lewat link / QR unit).
export async function POST(req) {
  const body = await req.json().catch(() => null);
  if (!body) return bad('Data tidak terbaca.');
  const slug = String(body.slug || '');
  if (!SLUG_RE.test(slug)) return bad('Link unit tidak valid.', 404);

  const nrp = cleanNrp(body.nrp);
  const nama = cleanText(body.name, 80);
  const catatan = cleanText(body.notes, 500);
  const shift = String(body.shift || '');
  const meter = cleanText(body.meter, 20);
  const date = String(body.date || '');
  if (!NRP_RE.test(nrp)) return bad('NRP tidak valid. Gunakan 4 sampai 15 huruf atau angka.');
  if (nama.length < 2) return bad('Nama operator wajib diisi.');
  if (!P2H_SHIFT.includes(shift)) return bad('Pilih shift.');
  if (body.declare !== true) return bad('Centang pernyataan bahwa pemeriksaan sudah dilakukan dengan benar.');
  const today = jakartaToday();
  if (!isDate(date) || date > today || date < addDays(today, -1)) return bad('Tanggal P2H harus hari ini (atau kemarin untuk shift malam).');

  const sql = db();
  const rows = await sql`SELECT id, tpl_key, is_active FROM p2h_unit WHERE slug = ${slug}`;
  const unit = rows[0];
  if (!unit) return bad('Unit tidak ditemukan.', 404);
  if (!unit.is_active) return bad('Unit ini tidak aktif.', 409);
  const tpl = p2hTemplate(unit.tpl_key);
  if (!tpl) return bad('Jenis alat unit belum dikenal. Hubungi admin.', 409);
  if (tpl.meter && !/^[0-9][0-9.,]{0,18}$/.test(meter)) return bad(`${tpl.meter} wajib diisi dengan angka.`);

  if (!Array.isArray(body.items) || body.items.length !== tpl.items.length) return bad('Daftar poin P2H baru saja diubah. Muat ulang halaman ini lalu isi lagi.');
  const items = [];
  for (let i = 0; i < tpl.items.length; i++) {
    const it = body.items[i] || {};
    if (!['ok', 'bad', 'na'].includes(it.r)) return bad(`Poin ${i + 1} belum dijawab.`);
    const n = cleanText(it.n, 500);
    if (it.r === 'bad' && n.length < 3) return bad(`Jelaskan kerusakan pada poin ${i + 1}.`);
    items.push({ g: tpl.items[i].g, t: tpl.items[i].t, k: tpl.items[i].k, r: it.r, n: it.r === 'bad' ? n : '' });
  }
  const status = p2hStatus(items);

  // Cegah kiriman ganda akibat dobel klik.
  const dup = await sql`SELECT 1 FROM p2h_log WHERE unit_id = ${unit.id} AND nrp = ${nrp} AND created_at > now() - interval '30 seconds'`;
  if (dup.length) return bad('P2H yang sama baru saja tersimpan.', 429);

  const ins = await sql`INSERT INTO p2h_log (unit_id, tanggal, shift, nrp, nama, meter, tpl_key, status, items, catatan)
    VALUES (${unit.id}, ${date}::date, ${shift}, ${nrp}, ${nama}, ${meter}, ${tpl.key}, ${status}, ${JSON.stringify(items)}::jsonb, ${catatan})
    RETURNING id`;
  const rusak = items.filter((x) => x.r === 'bad').length;
  return NextResponse.json({ ok: true, id: ins[0].id, status, rusak });
}
