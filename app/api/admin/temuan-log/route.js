import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { isUnlockedReq } from '@/lib/guard';
import { isDate, jakartaToday } from '@/lib/format';
import { NRP_RE, cleanNrp, cleanText } from '@/lib/validate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const bad = (error, status = 400) => NextResponse.json({ error }, { status });

// Mencatat progres perbaikan atau closing sebuah temuan. Terkunci kata sandi.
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
  if (!/^(\d{1,12}:\d{1,3}|a\d{1,12})$/.test(fid)) return bad('Temuan tidak dikenal.');
  if (!['progres', 'closing'].includes(status)) return bad('Status harus Progres atau Closing.');
  if (!NRP_RE.test(nrp)) return bad('NRP tidak valid. Gunakan 4 sampai 15 huruf atau angka.');
  if (name.length < 2) return bad('Nama wajib diisi.');
  if (note.length < 5) return bad(status === 'closing' ? 'Jelaskan perbaikan yang sudah dilakukan.' : 'Jelaskan progres perbaikan.');
  const today = jakartaToday();
  if (!isDate(date) || date > today) return bad('Tanggal tidak boleh kosong atau melewati hari ini.');

  const sql = db();
  // Temuan harus ada, dan tanggal catatan tidak boleh lebih awal dari tanggal temuan.
  let assetId;
  let tgl;
  if (fid.startsWith('a')) {
    const r = await sql`SELECT id, has_finding, last_inspection::text AS d FROM assets WHERE id = ${Number(fid.slice(1))}`;
    if (!r[0] || !r[0].has_finding) return bad('Temuan tidak ditemukan.', 404);
    assetId = r[0].id;
    tgl = r[0].d || '';
  } else {
    const [iid, idx] = fid.split(':').map(Number);
    const r = await sql`SELECT asset_id, inspected_on::text AS d, items FROM inspections WHERE id = ${iid} AND kind = 'inspeksi'`;
    const it = r[0] && Array.isArray(r[0].items) ? r[0].items[idx] : null;
    if (!it || it.r !== 'tem') return bad('Temuan tidak ditemukan.', 404);
    assetId = r[0].asset_id;
    tgl = r[0].d;
  }
  if (tgl && date < tgl) return bad('Tanggal tidak boleh lebih awal dari tanggal temuan.');

  const logs = await sql`SELECT status FROM finding_log WHERE fid = ${fid} ORDER BY logged_on DESC, id DESC`;
  if (logs.some((l) => l.status === 'closing')) return bad('Temuan ini sudah closing.', 409);

  await sql`INSERT INTO finding_log (fid, asset_id, status, logged_on, nrp, name, note)
            VALUES (${fid}, ${assetId}, ${status}, ${date}::date, ${nrp}, ${name}, ${note})`;

  // Bila semua poin temuan pada inspeksi terakhir aset sudah closing, tandai aset "sudah follow up" agar angka dashboard ikut.
  let assetClosed = false;
  if (status === 'closing') {
    const last = await sql`SELECT id, items FROM inspections WHERE asset_id = ${assetId} AND kind = 'inspeksi' ORDER BY inspected_on DESC, id DESC LIMIT 1`;
    let allClosed = true;
    if (last[0] && Array.isArray(last[0].items) && last[0].result !== 'sesuai') {
      const fids = last[0].items.map((x, i) => (x.r === 'tem' ? `${last[0].id}:${i}` : null)).filter(Boolean);
      if (fids.length) {
        const done = await sql`SELECT DISTINCT fid FROM finding_log WHERE fid = ANY(${fids}::text[]) AND status = 'closing'`;
        allClosed = done.length >= fids.length;
      }
    }
    if (allClosed) {
      assetClosed = true;
      await sql`INSERT INTO inspections (asset_id, kind, inspected_on, nrp, inspector_name, result, items, notes)
                VALUES (${assetId}, 'followup', ${date}::date, ${nrp}, ${name}, 'followup', '[]'::jsonb, ${note})`;
      await sql`UPDATE assets SET followed_up = true, updated_at = now() WHERE id = ${assetId}`;
    }
  }
  return NextResponse.json({ ok: true, assetClosed });
}
