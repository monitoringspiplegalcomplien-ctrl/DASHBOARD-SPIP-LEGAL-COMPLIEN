import Link from 'next/link';
import AutoFilter from '@/components/AutoFilter';
import KalibrasiAction from '@/components/KalibrasiAction';
import { fmtDate } from '@/lib/format';
import { kalParams, loadKalibrasi } from '@/lib/kalibrasi';
import { KAL_JENIS, KAL_PILL, layakText, sisaText, umurText } from '@/lib/kalibrasiShared';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
export const metadata = { title: 'Data kalibrasi' };

export default async function Page({ searchParams }) {
  const f = kalParams(searchParams || {});
  let data = null;
  try {
    data = await loadKalibrasi(f);
  } catch {
    data = null;
  }
  const k = data && data.kpi;
  const masalah = k ? k.exp + k.belum : 0;

  return (
    <>
      {!data && <div className="card empty"><p className="muted">Tabel kalibrasi belum siap. Muat ulang halaman ini setelah aplikasi dijalankan ulang, atau jalankan db/migrations/009-kalibrasi.sql.</p></div>}

      {data && (
        <>
          {masalah > 0 && (
            <div className="card kal-warn noprint" role="alert">
              <div>
                <b>{masalah} alat tidak layak digunakan</b> ({k.belum} belum kalibrasi, {k.exp} expired). Pasang tag peringatan pada alat tersebut.
              </div>
            </div>
          )}

          {k.soon > 0 && (
            <div className="card kal-warn noprint" role="alert" style={{ borderLeftColor: '#f59e0b', background: '#fff8e6' }}>
              <div><b>{k.soon} alat segera habis masa kalibrasinya</b> (sisa 30 hari atau kurang). Jadwalkan kalibrasi ulang sebelum masa berlaku berakhir.</div>
            </div>
          )}

          <section className="kpis kpis5">
            <div className="tile" style={{ '--tc': 'var(--c-tem)' }}><div className="tile-l">Total alat</div><div className="tile-v">{k.total}</div><div className="tile-s">{k.pct}% layak digunakan</div></div>
            <div className="tile" style={{ '--tc': '#0d9488' }}><div className="tile-l">Berlaku</div><div className="tile-v">{k.ok}</div><div className="tile-s">sisa lebih dari 30 hari</div></div>
            <div className="tile" style={{ '--tc': '#f59e0b' }}><div className="tile-l">Segera habis</div><div className="tile-v">{k.soon}</div><div className="tile-s">sisa 30 hari atau kurang</div></div>
            <div className="tile" style={{ '--tc': '#c62828' }}><div className="tile-l">Expired</div><div className="tile-v">{k.exp}</div><div className="tile-s">dilarang digunakan</div></div>
            <div className="tile" style={{ '--tc': '#7f1d1d' }}><div className="tile-l">Belum kalibrasi</div><div className="tile-v">{k.belum}</div><div className="tile-s">dilarang digunakan</div></div>
          </section>

          <form className="card filters" method="get" action="/admin/kalibrasi">
            <div className="filter-grid">
              <label className="field"><span>Jenis alat</span>
                <select name="j" defaultValue={f.j}>
                  <option value="">(Semua)</option>
                  {KAL_JENIS.map((j) => <option key={j.key} value={j.key}>{j.name}</option>)}
                </select>
              </label>
              <label className="field"><span>Status</span>
                <select name="st" defaultValue={f.st}>
                  <option value="">Semua</option>
                  <option value="masalah">Tidak layak (belum + expired)</option>
                  <option value="belum">Belum kalibrasi</option>
                  <option value="exp">Expired</option>
                  <option value="soon">Segera habis</option>
                  <option value="ok">Berlaku</option>
                </select>
              </label>
              <label className="field"><span>Cari</span><input type="search" name="q" defaultValue={f.q} placeholder="kode, merk, no. seri, no. sertifikat…" /></label>
            </div>
            <AutoFilter />
            <noscript><button className="btn primary">Terapkan</button></noscript>
          </form>

          <h2 className="sec">Daftar alat ({data.rows.length})</h2>
          {data.rows.length ? (
            <div className="tscroll">
              <table className="gt-fit">
                <thead>
                  <tr>
                    <th className="no">No</th><th className="l">Kode</th><th className="l">Jenis alat</th><th className="l">Merk / No. seri</th><th className="l">Lokasi</th>
                    <th className="l">Tgl kalibrasi</th><th className="l">Berlaku sampai</th><th className="l">Sisa / lewat</th><th className="l">Umur</th>
                    <th>Status kelayakan</th><th className="l">Sertifikat</th><th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((r, i) => (
                    <tr key={r.id}>
                      <td className="no">{i + 1}</td>
                      <td className="l nowrap"><b>{r.kode}</b></td>
                      <td className="l">{r.jenis}</td>
                      <td className="l">{r.merk || '–'}<br /><span className="muted small">{r.no_seri || '–'}</span></td>
                      <td className="l">{r.lokasi || '–'}</td>
                      <td className="l nowrap">{r.tgl ? fmtDate(r.tgl) : '–'}</td>
                      <td className="l nowrap">{r.berlaku ? fmtDate(r.berlaku) : '–'}</td>
                      <td className="l nowrap">{r.berlaku ? sisaText(r.st.days) : '–'}</td>
                      <td className="l nowrap">{r.tgl ? umurText(r.tgl, data.today) : '–'}</td>
                      <td><span className={`pill ${KAL_PILL[r.st.key]}`}>{r.st.label}</span><br /><span className="muted small">{layakText(r.st)}</span></td>
                      <td className="l">
                        {r.file_id ? <a href={`/api/admin/kalibrasi/file?id=${r.file_id}`} target="_blank" rel="noreferrer">Lihat sertifikat</a> : <span className="muted small">{r.log_id ? 'Belum dilampirkan' : '–'}</span>}
                        {r.no_sertifikat ? <><br /><span className="muted small">No. {r.no_sertifikat}</span></> : null}
                        {r.lembaga ? <><br /><span className="muted small">{r.lembaga}</span></> : null}
                      </td>
                      <td className="nowrap">
                        <KalibrasiAction a={{ id: r.id, kode: r.kode, jenis: r.jenis, bulan: r.bulan, ket: KAL_JENIS.find((j) => j.key === r.jenis_key)?.ket || '' }} />{' '}
                        <Link className="btn sm" href={`/admin/kalibrasi/tag?id=${r.id}`}>Tag</Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="card empty"><p className="muted">{k.total ? 'Tidak ada alat pada filter ini.' : 'Belum ada alat. Tambahkan di menu Kelola alat.'}</p></div>
          )}
        </>
      )}
    </>
  );
}
