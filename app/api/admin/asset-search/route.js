import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;

// Pencarian aset ringkas untuk pemilih unit di Pusat unduhan (QR PNG, PPT riwayat unit).
export async function GET(req) {
  const q = (new URL(req.url).searchParams.get('q') || '').toLowerCase().trim().slice(0, 80);
  const terms = q.split(/\s+/).filter(Boolean).slice(0, 5);
  const params = [];
  const conds = ['a.is_active'];
  terms.forEach((t) => {
    params.push(`%${t}%`);
    conds.push(`lower(a.kode_aset || ' ' || a.jenis || ' ' || a.detail_jenis || ' ' || a.lokasi) LIKE $${params.length}`);
  });
  try {
    const rows = await db().query(
      `SELECT a.slug, a.kode_aset, a.kategori, a.jenis, a.detail_jenis, a.lokasi FROM assets a
        WHERE ${conds.join(' AND ')} ORDER BY a.kategori, a.jenis, a.detail_jenis, a.kode_aset LIMIT 30`, params);
    return NextResponse.json({ rows }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
