import Link from 'next/link';
import { headers } from 'next/headers';
import QRCode from 'qrcode';
import PrintButton from '@/components/PrintButton';
import { fmtDate } from '@/lib/format';
import { loadSertifikat } from '@/lib/sertifikat';
import { sertName } from '@/lib/sertShared';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
export const metadata = { title: 'Cetak kartu SIO' };

const one = (v) => (Array.isArray(v) ? v[0] : v) || '';
const MAX = 40;
const NAMA_PERUSAHAAN = process.env.COMPANY_NAME || 'PT KPP Mining';

// Kartu SIO internal perusahaan (ukuran kartu ID 85,6 x 54 mm, 8 kartu per lembar A4). Bukan pengganti SIO resmi Kemnaker.
export default async function Page({ searchParams }) {
  const sp = searchParams || {};
  const embed = one(sp.embed) === '1';
  const ids = one(sp.id).split(',').map((x) => parseInt(x, 10)).filter((n) => Number.isInteger(n) && n > 0);
  let data = null;
  try {
    data = await loadSertifikat({ v: 'sio' });
  } catch {
    data = null;
  }
  const all = data ? data.rows.filter((r) => r.latest) : [];
  const rows = (ids.length ? all.filter((r) => ids.includes(Number(r.id))) : all.filter((r) => r.st.key !== 'exp')).slice(0, MAX);
  const h = headers();
  const origin = `${h.get('x-forwarded-proto') || 'https'}://${h.get('host') || ''}`;
  const cards = [];
  for (const r of rows) {
    const svg = await QRCode.toString(`${origin}/admin/sertifikat?v=sio&q=${encodeURIComponent(r.nama)}`, { type: 'svg', margin: 0, width: 92, errorCorrectionLevel: 'M' });
    cards.push({ ...r, svg });
  }
  const pages = [];
  for (let i = 0; i < cards.length; i += 8) pages.push(cards.slice(i, i + 8));

  return (
    <>
      {embed && <style>{`header.topbar, .uji-ticker, .navprog, .noprint, .noprint * { display: none !important; } .wrap.page { padding: 8px !important; }`}</style>}
      <style>{`
        @media print { @page { size: A4 portrait; margin: 8mm; } .page, main { padding: 0 !important; max-width: none !important; } }
        .sio-sheet { display: grid; grid-template-columns: repeat(2, 85.6mm); gap: 4mm; justify-content: center; margin: 0 auto 6mm; break-after: page; }
        .sio-card { width: 85.6mm; height: 54mm; border: 0.3mm solid #0b5e55; border-radius: 3mm; background: #fff; color: #10201e; display: flex; flex-direction: column; overflow: hidden; font-size: 8pt; line-height: 1.25; break-inside: avoid; }
        .sio-head { background: #0b5e55; color: #fff; padding: 1.6mm 3mm; display: flex; justify-content: space-between; align-items: center; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .sio-head b { font-size: 9.5pt; letter-spacing: 0.2mm; }
        .sio-head small { font-size: 6.5pt; opacity: 0.9; }
        .sio-body { display: flex; gap: 2.5mm; padding: 2mm 3mm; flex: 1; min-height: 0; }
        .sio-foto { width: 19mm; height: 25mm; border: 0.25mm dashed #7a8d8a; overflow: hidden; display: grid; place-items: center; font-size: 6pt; color: #7a8d8a; flex: none; text-align: center; }
        .sio-isi { flex: 1; min-width: 0; }
        .sio-isi dl { margin: 0; display: grid; grid-template-columns: 17mm 1fr; gap: 0.5mm 1.5mm; }
        .sio-isi dt { color: #5b6e6b; }
        .sio-isi dd { margin: 0; font-weight: 600; overflow-wrap: anywhere; }
        .sio-nama { font-size: 10pt; font-weight: 700; margin: 0 0 1mm; }
        .sio-qr { width: 15mm; height: 15mm; flex: none; align-self: flex-end; }
        .sio-qr svg { width: 100%; height: 100%; display: block; }
        .sio-foot { display: flex; justify-content: space-between; align-items: center; gap: 2mm; padding: 1mm 3mm; border-top: 0.25mm solid #cfe0dd; font-size: 6pt; color: #5b6e6b; }
        .sio-st { font-weight: 700; padding: 0.2mm 1.6mm; border-radius: 1mm; font-size: 6.5pt; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .sio-st.ok { background: #d9f2e3; color: #0f5b2e; } .sio-st.soon { background: #fff0cc; color: #7a4a00; } .sio-st.exp { background: #fbd9d9; color: #8a1313; }
      `}</style>
      <div className="tag-bar noprint">
        <div>
          <h1>Cetak kartu SIO</h1>
          <p className="muted">
            {!data ? 'Tabel sertifikat belum siap.' : cards.length
              ? `${cards.length} kartu siap cetak (8 kartu per lembar A4, ukuran kartu ID). Klik Cetak, lalu pilih printer atau "Simpan sebagai PDF". Foto diambil otomatis dari file sertifikat; bila kosong, tempel foto pada kotak foto.`
              : 'Belum ada SIO yang bisa dicetak. SIO yang kedaluwarsa tidak ikut dicetak otomatis.'}
          </p>
        </div>
        <div className="row">
          {cards.length > 0 && <PrintButton label="Cetak kartu" />}
          <Link className="btn" href="/admin/sertifikat?v=sio">Kembali ke daftar SIO</Link>
        </div>
      </div>
      {pages.map((pg, pi) => (
        <section className="sio-sheet" key={pi}>
          {pg.map((c) => (
            <article className="sio-card" key={c.id}>
              <header className="sio-head">
                <b>SURAT IZIN OPERATOR (SIO)</b>
                <small>{NAMA_PERUSAHAAN}</small>
              </header>
              <div className="sio-body">
                <div className="sio-foto">{c.foto_id ? <img src={`/api/admin/sertifikat/file?id=${c.foto_id}&view=1`} alt={`Foto ${c.nama}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <>Foto<br />3 x 4</>}</div>
                <div className="sio-isi">
                  <p className="sio-nama">{c.nama}</p>
                  <dl>
                    <dt>Jabatan</dt><dd>{c.jabatan || '–'}</dd>
                    <dt>Izin untuk</dt><dd>{c.bidang || sertName(c.jenis_key)}</dd>
                    <dt>No. SIO</dt><dd>{c.no_sertifikat || '–'}</dd>
                    <dt>Berlaku s.d.</dt><dd>{fmtDate(c.berlaku_sampai)}</dd>
                    <dt>Sertifikat</dt><dd>{c.ada_sert ? 'Terpenuhi' : 'Belum ada'}</dd>
                  </dl>
                </div>
                <div className="sio-qr" dangerouslySetInnerHTML={{ __html: c.svg }} />
              </div>
              <footer className="sio-foot">
                <span>Izin internal perusahaan. Bukan pengganti SIO Kemnaker.</span>
                <span className={`sio-st ${c.st.key === 'exp' ? 'exp' : c.st.key === 'soon' ? 'soon' : 'ok'}`}>{c.st.key === 'exp' ? 'KEDALUWARSA' : c.st.key === 'soon' ? 'SEGERA HABIS' : 'BERLAKU'}</span>
              </footer>
            </article>
          ))}
        </section>
      ))}
    </>
  );
}
