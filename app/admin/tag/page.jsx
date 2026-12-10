import Link from 'next/link';
import QRCode from 'qrcode';
import PrintButton from '@/components/PrintButton';
import { parseFilters } from '@/lib/stats';
import { loadTemuan, temuanParams } from '@/lib/temuan';
import { fmtDate, jakartaToday } from '@/lib/format';
import { baseUrl } from '@/lib/url';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
export const metadata = { title: 'Tag peralatan rusak' };

const one = (v) => (Array.isArray(v) ? v[0] : v) || '';
const MAX_TAG = 40;
const BASE_LAW = 'UU No. 1 Tahun 1970 (Keselamatan Kerja) dan Permen ESDM No. 26 Tahun 2018 (SMKP Minerba)';
const uniq = (arr) => [...new Set(arr.filter(Boolean))];

// Mengelompokkan temuan yang masih menunggu tindak lanjut menjadi satu tag per unit.
async function loadTags(sp) {
  const slugs = one(sp.slug).split(',').map((x) => x.trim()).filter(Boolean).slice(0, MAX_TAG);
  const today = jakartaToday();
  const f = parseFilters(sp);
  const tp = temuanParams(sp);
  const data = await loadTemuan(slugs.length
    ? { start: '2000-01-01', end: today, st: 'terbuka' }
    : { start: f.from, end: f.to, k: f.k, j: f.j, d: f.d, st: 'terbuka', q: tp.q });
  const by = new Map();
  data.detail.forEach((r) => {
    if (r.kategori !== 'Peralatan') return; // tag rusak hanya untuk kategori Peralatan
    if (slugs.length && !slugs.includes(r.slug)) return;
    if (!by.has(r.slug)) by.set(r.slug, []);
    by.get(r.slug).push(r);
  });
  return Array.from(by.values()).slice(0, MAX_TAG);
}

export default async function Page({ searchParams }) {
  const sp = searchParams || {};
  const groups = await loadTags(sp);
  const base = baseUrl();
  const today = jakartaToday();
  const tags = await Promise.all(groups.map(async (g) => {
    const first = g[0]; // temuan terbaru
    const points = [];
    g.forEach((r) => { if (!points.some((p) => p.poin === r.poin)) points.push({ poin: r.poin, ket: r.ket, saran: r.saran }); });
    const last = g.reduce((m, r) => (r.tgl > m ? r.tgl : m), '');
    return {
      slug: first.slug,
      kode: first.kode_aset || '–',
      nama: first.detail_jenis || first.jenis,
      kategori: first.kategori,
      lokasi: first.lokasi,
      tgl: last,
      oleh: first.pemeriksa,
      nrp: first.nrp,
      points: points.slice(0, 6),
      more: Math.max(0, points.length - 6),
      segera: uniq(points.map((p) => p.saran.segera)).slice(0, 3),
      dasar: uniq(points.map((p) => p.saran.dasar)).slice(0, 3),
      no: `RK/${(first.kode_aset || first.slug.slice(0, 6)).toString().replace(/[^A-Za-z0-9]/g, '').toUpperCase()}/${last.replace(/-/g, '').slice(2)}`,
      svg: await QRCode.toString(`${base}/i/${first.slug}`, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' }),
    };
  }));
  const pages = [];
  for (let i = 0; i < tags.length; i += 2) pages.push(tags.slice(i, i + 2));

  return (
    <>
      <style>{'@media print { @page { size: A4 portrait; margin: 8mm; } .page, main { padding: 0 !important; max-width: none !important; } }'}</style>
      <div className="tag-bar noprint">
        <div>
          <h1>Tag peralatan rusak</h1>
          <p className="muted">{tags.length ? `${tags.length} tag siap cetak (2 tag per lembar A4). Cetak, potong, lubangi, lalu gantungkan pada unit.` : 'Tidak ada peralatan dengan temuan yang menunggu tindak lanjut. Tag rusak hanya untuk kategori Peralatan.'}</p>
        </div>
        <div className="row">
          {tags.length > 0 && <PrintButton label="Cetak tag" />}
          <Link className="btn" href="/admin/temuan">Kembali ke Temuan</Link>
        </div>
      </div>

      {pages.map((pair, pi) => (
        <section className="tag-page" key={pi}>
          {pair.map((t) => (
            <article className="rtag" key={t.slug}>
              <div className="rtag-hole" aria-hidden="true" />
              <header className="rtag-head">
                <div className="rtag-ico" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="46" height="46" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l10 18H2L12 3z" /><path d="M12 10v5M12 18v.01" /></svg>
                </div>
                <div className="rtag-title">
                  <h2>PERALATAN RUSAK</h2>
                  <p>DILARANG DIOPERASIKAN <span>·</span> DO NOT OPERATE</p>
                </div>
                <div className="rtag-no"><small>No. Tag</small><b>{t.no}</b></div>
              </header>

              <div className="rtag-body">
                <div className="rtag-main">
                  <dl className="rtag-id">
                    <div><dt>Kode unit</dt><dd><b>{t.kode}</b></dd></div>
                    <div><dt>Jenis / item</dt><dd>{t.nama}</dd></div>
                    <div><dt>Kategori</dt><dd>{t.kategori}</dd></div>
                    <div><dt>Lokasi</dt><dd>{t.lokasi || '–'}</dd></div>
                    <div><dt>Tanggal ditemukan</dt><dd>{fmtDate(t.tgl)}</dd></div>
                    <div><dt>Ditemukan oleh</dt><dd>{t.oleh}{t.nrp && t.nrp !== '–' ? ` (NRP ${t.nrp})` : ''}</dd></div>
                  </dl>
                  <h3>Keterangan kerusakan</h3>
                  <ol className="rtag-list">
                    {t.points.map((p) => <li key={p.poin}>{p.poin}{p.ket ? <span> — {p.ket}</span> : null}</li>)}
                    {t.more > 0 ? <li className="muted">dan {t.more} temuan lain (lihat sistem)</li> : null}
                  </ol>
                  <h3>Tindakan segera</h3>
                  <ul className="rtag-list plain">
                    {t.segera.map((s) => <li key={s}>{s}</li>)}
                  </ul>
                </div>
                <aside className="rtag-side">
                  <div className="rtag-qr" dangerouslySetInnerHTML={{ __html: t.svg }} />
                  <small>Scan untuk membuka riwayat dan checklist unit</small>
                </aside>
              </div>

              <p className="rtag-warn">
                Peralatan ini dinyatakan <b>tidak laik operasi</b>. Dilarang dioperasikan, dipindahkan, atau dilepas tag-nya tanpa izin Pengawas / Penanggung Jawab.
                Tag hanya boleh dilepas setelah perbaikan selesai dan unit diverifikasi laik operasi.
              </p>

              <table className="rtag-sign">
                <thead><tr><th>Dipasang oleh</th><th>Disetujui Pengawas</th><th>Perbaikan selesai</th><th>Diverifikasi laik operasi</th></tr></thead>
                <tbody><tr><td><span>Nama / NRP</span><span>Tanggal</span></td><td><span>Nama / NRP</span><span>Tanggal</span></td><td><span>Tanggal</span><span>Oleh</span></td><td><span>Nama / NRP</span><span>Tanggal</span></td></tr></tbody>
              </table>

              <footer className="rtag-foot">
                <b>Dasar:</b> {BASE_LAW}{t.dasar.length ? `; ${t.dasar.join('; ')}` : ''}. Dicetak {fmtDate(today)}.
              </footer>
            </article>
          ))}
        </section>
      ))}
    </>
  );
}
