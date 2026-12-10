import QRCode from 'qrcode';
import QrCard from '@/components/QrCard';
import PrintButton from '@/components/PrintButton';
import P2hTabs from '@/components/P2hTabs';
import P2hUnitManager from '@/components/P2hUnitManager';
import { db } from '@/lib/db';
import { baseUrl } from '@/lib/url';
import { tplName } from '@/lib/p2h';
import { P2H_TEMPLATES } from '@/lib/p2hTemplates';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
export const metadata = { title: 'Unit dan QR P2H' };

export default async function Page() {
  let units = [];
  let failed = false;
  try {
    units = await db()`SELECT id, slug, kode, tpl_key, lokasi, keterangan, is_active FROM p2h_unit ORDER BY is_active DESC, tpl_key, kode`;
  } catch {
    failed = true;
  }
  const base = baseUrl();
  const active = units.filter((u) => u.is_active);
  const cards = await Promise.all(
    active.map(async (u) => ({
      slug: u.slug,
      kode_aset: u.kode,
      detail_jenis: tplName(u.tpl_key),
      jenis: tplName(u.tpl_key),
      lokasi: u.lokasi,
      badge: 'P2H',
      noPpt: true,
      openLabel: 'Buka form P2H',
      foot: 'Scan untuk mengisi P2H (pemeriksaan harian) sebelum operasi',
      svg: await QRCode.toString(`${base}/p2h/${u.slug}`, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' }),
    }))
  );
  const rows = units.map((u) => ({ ...u, nama: tplName(u.tpl_key) }));

  return (
    <>
      <div className="page-h noprint">
        <h1>Unit dan QR P2H</h1>
        <p className="muted">Daftarkan unit, cetak QR, lalu tempel di unit. Operator scan QR untuk membuka form P2H unit itu.</p>
      </div>
      <P2hTabs />
      {failed ? (
        <div className="card empty"><p className="muted">Tabel P2H belum siap. Muat ulang halaman ini setelah aplikasi dijalankan ulang, atau jalankan db/migrations/008-p2h.sql.</p></div>
      ) : (
        <>
          <div className="noprint"><P2hUnitManager templates={P2H_TEMPLATES.map((t) => ({ key: t.key, name: t.name }))} units={rows} /></div>
          <div className="row spread noprint">
            <h2 className="sec" style={{ margin: 0 }}>QR unit aktif ({cards.length})</h2>
            <PrintButton label="Cetak label" />
          </div>
          {cards.length ? (
            <div className="qr-grid">
              {cards.map((r) => (
                <QrCard key={r.slug} r={r} url={`${base}/p2h/${r.slug}`} shortUrl={`${base.replace(/^https?:\/\//, '')}/p2h/${r.slug}`} />
              ))}
            </div>
          ) : (
            <div className="card empty"><p className="muted">Belum ada unit aktif. Tambahkan unit di atas.</p></div>
          )}
        </>
      )}
    </>
  );
}
