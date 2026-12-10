import { NextResponse } from 'next/server';
import { loadKalLogs } from '@/lib/kalibrasi';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Riwayat kalibrasi satu alat (untuk jendela Riwayat). Dilindungi login admin lewat middleware.
export async function GET(req) {
  const id = Number(new URL(req.url).searchParams.get('id'));
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: 'ID tidak valid.' }, { status: 400 });
  return NextResponse.json({ logs: await loadKalLogs(id) }, { headers: { 'Cache-Control': 'no-store' } });
}
