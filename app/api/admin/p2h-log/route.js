import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { isUnlockedReq } from '@/lib/guard';
import { isDate, jakartaToday } from '@/lib/format';
import { NRP_RE, cleanNrp, cleanText } from '@/lib/validate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const bad = (error, status = 400) => NextResponse.json({ error }, { status });

// Mencatat progres perbaikan atau closing temuan P2H. Terkunci kata sandi.
export async function POST(req) {
  if (!(await isUnlockedReq(req))) return bad('Terkunci. Buka kunci terlebih dahulu.', 423);
  const body = await req.json().catch(() => null);
  if (!body) return bad('Data tidak terbaca.');

  const fid = String(body.fid || '');
  const status = String(body.status || '');
  const date = String(body.date || '');
  const nrp = cleanNrp(body.nrp);
  const name = cleanText(body.name, 80);
  const note = cleanText(body.note, 500);
  if (!/^\d{1,12}:\d{1,3}$/.test(fid)) return bad('Temuan tidak dikenal.');
  if (!['progres', 'closing'].includes(status)) return bad('Status harus Progres atau Closing.');
  if (!NRP_RE.test(nrp)) return bad('NRP tidak valid. Gunakan 4 sampai 15 huruf atau angka.');
  if (name.length < 2) return bad('Nama wajib diisi.');
  if (note.length < 5) return bad(status === 'closing' ? 'Jelaskan perbaikan yang sudah dilakukan.' : 'Jelaskan progres perbaikan.');
  if (!isDate(date) || date > jakartaToday()) return bad('Tanggal tidak boleh kosong atau melewati hari ini.');

  const sql = db();
  const [lid, idx] = fid.split(':').map(Number);
  const r = await sql`SELECT unit_id, tanggal::text AS d, items FROM p2h_log WHERE id = ${lid}`;
  const it = r[0] && Array.isArray(r[0].items) ? r[0].items[idx] : null;
  if (!it || it.r !== 'bad') return bad('Temuan tidak ditemukan.', 404);
  if (date < r[0].d) return bad('Tanggal tidak boleh lebih awal dari tanggal temuan.');

  const logs = await sql`SELECT status FROM p2h_finding_log WHERE fid = ${fid}`;
  if (logs.some((l) => l.status === 'closing')) return bad('Temuan ini sudah closing.', 409);

  await sql`INSERT INTO p2h_finding_log (fid, unit_id, status, logged_on, nrp, name, note)
            VALUES (${fid}, ${r[0].unit_id}, ${status}, ${date}::date, ${nrp}, ${name}, ${note})`;
  return NextResponse.json({ ok: true });
}
