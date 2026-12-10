import { notFound } from 'next/navigation';
import Link from 'next/link';
import { db } from '@/lib/db';
import { addDays, jakartaToday } from '@/lib/format';
import { p2hTemplate } from '@/lib/p2hTemplates';
import { SLUG_RE } from '@/lib/validate';
import P2hForm from '@/components/P2hForm';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;

async function loadUnit(slug) {
  if (!SLUG_RE.test(slug)) return null;
  const rows = await db()`SELECT id, slug, kode, tpl_key, lokasi, keterangan, is_active FROM p2h_unit WHERE slug = ${slug}`;
  return rows[0] || null;
}

export async function generateMetadata({ params }) {
  const u = await loadUnit(params.slug);
  return { title: u ? `P2H ${u.kode}` : 'Unit tidak ditemukan' };
}

export default async function Page({ params }) {
  const unit = await loadUnit(params.slug);
  if (!unit) notFound();
  const tpl = p2hTemplate(unit.tpl_key);
  if (!tpl || !unit.is_active) {
    return (
      <main className="ck-wrap ck-main" style={{ paddingTop: 40 }}>
        <section className="ck-card">
          <h1 className="ck-h2">{unit.kode}</h1>
          <p className="muted">{unit.is_active ? 'Jenis alat unit ini belum dikenal. Hubungi admin.' : 'Unit ini tidak aktif. Hubungi admin bila link ini masih perlu dipakai.'}</p>
          <p><Link href="/p2h">Kembali ke daftar unit</Link></p>
        </section>
      </main>
    );
  }
  const today = jakartaToday();
  const last = await db()`SELECT shift, status, to_char(created_at AT TIME ZONE 'Asia/Jakarta', 'HH24:MI') AS jam
    FROM p2h_log WHERE unit_id = ${unit.id} AND tanggal = ${today}::date ORDER BY created_at DESC LIMIT 1`;
  return (
    <P2hForm
      unit={{ slug: unit.slug, kode: unit.kode, lokasi: unit.lokasi }}
      tpl={{ key: tpl.key, name: tpl.name, ref: tpl.ref, meter: tpl.meter, items: tpl.items }}
      today={today}
      yesterday={addDays(today, -1)}
      todayLog={last[0] || null}
    />
  );
}
