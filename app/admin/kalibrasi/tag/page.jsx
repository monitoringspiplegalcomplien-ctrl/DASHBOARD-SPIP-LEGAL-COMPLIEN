import Link from 'next/link';
import KalibrasiTabs from '@/components/KalibrasiTabs';
import PrintButton from '@/components/PrintButton';
import { fmtDate } from '@/lib/format';
import { loadKalibrasi } from '@/lib/kalibrasi';
import { intervalText, layakText, sisaText, umurText } from '@/lib/kalibrasiShared';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
export const metadata = { title: 'Tag kalibrasi' };

const one = (v) => (Array.isArray(v) ? v[0] : v) || '';
const MAX_TAG = 40;
const DASAR = 'UU No. 1 Tahun 1970 (Keselamatan Kerja) dan ketentuan kalibrasi alat ukur perusahaan';

export default async function Page({ searchParams }) {
  const sp = searchParams || {};
  const ids = one(sp.id).split(',').map((x) => parseInt(x, 10)).filter((n) => Number.isInteger(n) && n > 0).slice(0, MAX_TAG);
  let data = null;
  try {
    data = await loadKalibrasi(ids.length ? { ids } : { st: 'masalah' });
  } catch {
    data = null;
  }
  const rows = data ? data.rows.slice(0, MAX_TAG) : [];
  const today = data ? data.today : '';
  const tags = rows.map((r) => ({
    ...r,
    no: `KAL/${String(r.kode).replace(/[^A-Za-z0-9]/g, '').toUpperCase()}/${today.replace(/-/g, '').slice(2)}`,
    tone: r.st.key === 'ok' ? 'ok' : r.st.key === 'soon' ? 'soon' : 'bad',
    judul: r.st.key === 'belum' ? 'ALAT BELUM DIKALIBRASI' : r.st.key === 'exp' ? 'KALIBRASI KEDALUWARSA' : r.st.key === 'soon' ? 'SEGERA KALIBRASI ULANG' : 'TERKALIBRASI',
    sub: r.st.layak ? (r.st.key === 'soon' ? 'MASA BERLAKU HAMPIR HABIS' : 'LAYAK DIGUNAKAN') : 'DILARANG DIGUNAKAN · DO NOT USE',
  }));
  const pages = [];
  for (let i = 0; i < tags.length; i += 2) pages.push(tags.slice(i, i + 2));

  return (
    <>
      <style>{'@media print { @page { size: A4 portrait; margin: 8mm; } .page, main { padding: 0 !important; max-width: none !important; } }'}</style>
      <div className="noprint"><KalibrasiTabs /></div>
      <div className="tag-bar noprint">
        <div>
          <h1>Tag kalibrasi</h1>
          <p className="muted">
            {!data ? 'Tabel kalibrasi belum siap.' : tags.length
              ? `${tags.length} tag siap cetak (2 tag per lembar A4). Klik Cetak tag, lalu pilih printer atau "Simpan sebagai PDF" untuk mengunduh.`
              : 'Tidak ada alat yang belum dikalibrasi atau expired.'}
          </p>
        </div>
        <div className="row">
          {tags.length > 0 && <PrintButton label="Cetak / unduh tag" />}
          <Link className="btn" href="/admin/kalibrasi">Kembali ke Data kalibrasi</Link>
        </div>
      </div>

      {pages.map((pair, pi) => (
        <section className="tag-page" key={pi}>
          {pair.map((t) => (
            <article className={`rtag ${t.tone}`} key={t.id}>
              <div className="rtag-hole" aria-hidden="true" />
              <header className="rtag-head">
                <div className="rtag-ico" aria-hidden="true">
                  {t.st.layak ? (
                    <svg viewBox="0 0 24 24" width="46" height="46" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M8 12.5l3 3 5-6" /></svg>
                  ) : (
                    <svg viewBox="0 0 24 24" width="46" height="46" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l10 18H2L12 3z" /><path d="M12 10v5M12 18v.01" /></svg>
                  )}
                </div>
                <div className="rtag-title">
                  <h2>{t.judul}</h2>
                  <p>{t.sub}</p>
                </div>
                <div className="rtag-no"><small>No. Tag</small><b>{t.no}</b></div>
              </header>

              <div className="rtag-body">
                <div className="rtag-main">
                  <dl className="rtag-id">
                    <div><dt>Kode alat</dt><dd><b>{t.kode}</b></dd></div>
                    <div><dt>Jenis alat</dt><dd>{t.jenis}</dd></div>
                    <div><dt>Interval kalibrasi</dt><dd>{intervalText(t.bulan)}</dd></div>
                    <div><dt>Merk / tipe</dt><dd>{t.merk || '–'}</dd></div>
                    <div><dt>No. seri</dt><dd>{t.no_seri || '–'}</dd></div>
                    <div><dt>Lokasi</dt><dd>{t.lokasi || '–'}</dd></div>
                  </dl>
                  <h3>Keterangan waktu kalibrasi</h3>
                  {t.tgl ? (
                    <dl className="rtag-id">
                      <div><dt>Tanggal kalibrasi</dt><dd>{fmtDate(t.tgl)}</dd></div>
                      <div><dt>Berlaku sampai</dt><dd><b>{fmtDate(t.berlaku)}</b></dd></div>
                      <div><dt>{t.st.days < 0 ? 'Terlewat' : 'Sisa waktu'}</dt><dd><b>{sisaText(t.st.days)}</b></dd></div>
                      <div><dt>Umur kalibrasi</dt><dd>{umurText(t.tgl, today)}</dd></div>
                      <div><dt>No. sertifikat</dt><dd>{t.no_sertifikat || '–'}</dd></div>
                      <div><dt>Lembaga</dt><dd>{t.lembaga || '–'}</dd></div>
                    </dl>
                  ) : (
                    <p className="rtag-list" style={{ listStyle: 'none', paddingLeft: 0 }}>Alat ini belum memiliki catatan kalibrasi. Tidak ada sertifikat kelayakan.</p>
                  )}
                  <h3>Status kelayakan</h3>
                  <p className="rtag-stat">{layakText(t.st)}</p>
                </div>
              </div>

              <p className="rtag-warn">
                {t.st.layak
                  ? 'Alat ini telah dikalibrasi dan layak digunakan selama masa berlaku. Jadwalkan kalibrasi ulang sebelum tanggal berlaku berakhir.'
                  : 'Alat ini tidak layak digunakan karena kalibrasinya belum dilakukan atau sudah kedaluwarsa. Dilarang digunakan, dan tag tidak boleh dilepas sebelum alat dikalibrasi ulang dan sertifikat baru diterima.'}
              </p>

              <table className="rtag-sign">
                <thead><tr><th>Dipasang oleh</th><th>Disetujui Pengawas</th><th>Kalibrasi ulang selesai</th><th>Diverifikasi layak</th></tr></thead>
                <tbody><tr><td><span>Nama / NRP</span><span>Tanggal</span></td><td><span>Nama / NRP</span><span>Tanggal</span></td><td><span>Tanggal</span><span>No. sertifikat</span></td><td><span>Nama / NRP</span><span>Tanggal</span></td></tr></tbody>
              </table>

              <footer className="rtag-foot"><b>Dasar:</b> {DASAR}. Dicetak {fmtDate(today)}.</footer>
            </article>
          ))}
        </section>
      ))}
    </>
  );
}
