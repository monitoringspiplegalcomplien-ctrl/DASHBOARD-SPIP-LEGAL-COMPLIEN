import Link from 'next/link';
import AutoFilter from '@/components/AutoFilter';
import SertFileLink from '@/components/SertFileLink';
import KartuModal from '@/components/KartuModal';
import { fmtDate } from '@/lib/format';
import { SIO_KEYS, loadSertifikat, sertParams } from '@/lib/sertifikat';
import { SERT_BY_KEY, SERT_JENIS, SOON_DAYS, sertName, sisaText } from '@/lib/sertShared';
import { qs } from '@/lib/qs';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
export const metadata = { title: 'Sertifikat dan SIO' };

const pct = (n, t) => (t ? `${((n / t) * 100).toFixed(1).replace('.', ',')}%` : '0%');

export default async function Page({ searchParams }) {
  const f = sertParams(searchParams || {});
  let data = null;
  try {
    data = await loadSertifikat(f);
  } catch {
    data = null;
  }
  const k = data && data.kpi;
  const isP = f.v === 'sio';
  const keepV = isP ? 'sio' : '';
  const tiles = k ? [
    [isP ? 'Total SIO' : 'Total sertifikat', k.total, `${k.orang} orang`, 'var(--c-plan)', ''],
    ['Aktif', k.ok, `sisa lebih dari ${SOON_DAYS} hari`, '#0d9488', 'ok'],
    ['Segera habis', k.soon, `${SOON_DAYS} hari atau kurang`, '#f59e0b', 'soon'],
    ['Kedaluwarsa', k.exp, `${k.orangExp} orang perlu diperbarui`, '#dc2626', 'exp'],
  ] : [];

  return (
    <>
      {isP && <div className="row noprint"><Link className="btn sm" href="/admin/sertifikat">← Kembali ke daftar sertifikat</Link></div>}

      {!data && <div className="card empty"><p className="muted">Tabel sertifikat belum siap. Muat ulang halaman ini setelah aplikasi dijalankan ulang, atau jalankan db/migrations/010-sertifikat.sql.</p></div>}

      {data && (
        <>
          {k.exp > 0 && (
            <div className="card kal-warn noprint" role="alert">
              <div><b>{k.exp} {isP ? 'SIO' : 'sertifikat'} kedaluwarsa</b> ({k.orangExp} orang). Pemegangnya tidak boleh ditugaskan pada pekerjaan yang mewajibkan sertifikat tersebut sampai diperpanjang.</div>
              <Link className="btn primary" href={`/admin/sertifikat${qs({ v: keepV, st: 'exp' })}`}>Lihat yang kedaluwarsa</Link>
            </div>
          )}
          {isP && k.tanpaSert > 0 && (
            <div className="card kal-warn noprint" role="alert">
              <div><b>{k.tanpaSert} SIO belum punya sertifikat yang berlaku.</b> SIO hanya sah bila pemegangnya sudah memiliki sertifikat kompetensi. Lengkapi sertifikatnya di Data &amp; Excel, tab Sertifikat.</div>
            </div>
          )}
          <div className="kpis">
            {tiles.map(([l, v, s, c, key]) => (
              <Link key={l} className={`tile tile-link${f.st === key && key ? ' on' : ''}`} style={{ '--tc': c }} href={`/admin/sertifikat${qs({ v: keepV, st: key && f.st !== key ? key : '', j: f.j, q: f.q })}`}>
                <div className="tile-l">{l}</div>
                <div className="tile-v">{v}{key ? <span className="tile-pct">{pct(v, k.total)}</span> : null}</div>
                <div className="tile-s">{s}</div>
              </Link>
            ))}
          </div>

          <form className="card filters" method="get" action="/admin/sertifikat">
            {isP && <input type="hidden" name="v" value="sio" />}
            <div className="filter-grid">
              <label className="field"><span>Status</span>
                <select name="st" defaultValue={f.st}>
                  <option value="">Terkini (semua)</option>
                  <option value="ok">Aktif</option>
                  <option value="soon">Segera habis</option>
                  <option value="exp">Kedaluwarsa</option>
                  <option value="old">Riwayat (sudah diperbarui)</option>
                </select>
              </label>
              {(
              <label className="field"><span>Jenis sertifikat</span>
                <select name="j" defaultValue={f.j}>
                  <option value="">(Semua)</option>
                  {SERT_JENIS.filter((j) => j.key !== 'lainnya' && SIO_KEYS.includes(j.key) === isP).map((j) => <option key={j.key} value={j.key}>{j.short}</option>)}
                </select>
              </label>
              )}
              <label className="field"><span>Cari</span><input type="search" name="q" defaultValue={f.q} placeholder="nama, jabatan, no. sertifikat…" /></label>
            </div>
            <AutoFilter />
            <noscript><button className="btn primary">Terapkan</button></noscript>
          </form>

          <div className="row spread">
            <h2 className="sec">{isP ? 'Daftar SIO' : 'Daftar sertifikat'} ({data.rows.length})</h2>
            {data.nSio > 0 && <KartuModal cls="btn primary noprint" label={`Cetak semua kartu SIO aktif (${data.nSio})`} />}
          </div>
          <div className="tscroll uji-list">
            <table>
              <thead>
                <tr>
                  <th className="no">No</th><th>Nama</th><th>Jabatan</th><th>{isP ? 'Jenis SIO' : 'Jenis sertifikat'}</th><th>Bidang / kualifikasi</th><th>No. sertifikat</th><th>Penerbit</th>
                  <th>Tanggal terbit</th><th>Berlaku sampai</th><th>Sisa</th>{isP && <th>Sertifikat</th>}<th>Status</th>{!isP && <th>SIO</th>}<th>File</th>{isP && <th className="noprint">Cetak</th>}
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r, i) => (
                  <tr key={r.id} className={r.st.key === 'exp' ? 'uji-row-exp' : r.st.key === 'soon' ? 'uji-row-soon' : r.st.key === 'old' ? 'muted' : ''}>
                    <td className="no">{i + 1}</td>
                    <td><b>{r.nama}</b></td>
                    <td>{r.jabatan || '–'}</td>
                    <td>{sertName(r.jenis_key)}</td>
                    <td>{r.bidang || '–'}</td>
                    <td>{r.no_sertifikat || '–'}</td>
                    <td>{r.penerbit || '–'}</td>
                    <td>{r.tgl_terbit ? fmtDate(r.tgl_terbit) : '–'}</td>
                    <td><b>{fmtDate(r.berlaku_sampai)}</b></td>
                    <td>{r.st.key === 'old' ? '–' : sisaText(r.st.days)}</td>
                    {isP && <td>{r.ada_sert ? <span className="pill st-ok">Ada</span> : <span className="pill st-exp">Belum ada</span>}</td>}
                    <td><span className={`pill st-${r.st.key === 'old' ? 'ok' : r.st.key}`}>{r.st.label}</span></td>
                    {!isP && (
                      <td>
                        {r.sio && r.sio.length ? r.sio.map((o) => (
                          <div key={o.id} className="nowrap">
                            <span className={`pill st-${o.st.key}`}>{(SERT_BY_KEY[o.jenis_key] || {}).short || o.jenis_key}</span>{' '}
                            <span className="muted small">s.d. {fmtDate(o.berlaku_sampai)}</span>{' '}
                            <KartuModal id={o.id} label="Cetak" />
                          </div>
                        )) : <span className="muted">–</span>}
                      </td>
                    )}
                    <td>{r.file_id ? <SertFileLink id={r.file_id} page={r.file_page || 1} /> : '–'}</td>
                    {isP && <td className="noprint">{r.latest ? <KartuModal id={r.id} /> : '–'}</td>}
                  </tr>
                ))}
                {!data.rows.length && (
                  <tr><td colSpan={14} className="muted" style={{ padding: 18 }}>{k.total ? 'Tidak ada sertifikat pada filter ini.' : (isP ? 'Belum ada SIO. Tambahkan SIO lewat menu Data & Excel, tab Sertifikat.' : 'Belum ada data. Tambahkan lewat menu Data & Excel, tab Sertifikat.')}</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <p className="muted small">Menampilkan data terbaru per orang, jenis, dan bidang; yang lama tersimpan sebagai riwayat{data.history ? ` (${data.history})` : ''}. Segera habis bila sisa {SOON_DAYS} hari atau kurang.</p>

          <h2 className="sec">Acuan regulasi masa berlaku</h2>
          <div className="tscroll">
            <table className="gt-fit">
              <thead><tr><th className="l">Jenis sertifikat</th><th>Acuan masa berlaku</th><th className="l">Dasar</th></tr></thead>
              <tbody>
                {SERT_JENIS.filter((j) => j.key !== 'lainnya' && SIO_KEYS.includes(j.key) === isP).map((j) => (
                  <tr key={j.key}><td className="l"><b>{j.short}</b><br /><span className="muted small">{j.name}</span></td><td>{j.tahun ? `${j.tahun} tahun` : 'Sesuai sertifikat'}</td><td className="l">{j.dasar}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted small">Yang berlaku adalah tanggal pada sertifikat. Acuan tahun dipakai hanya untuk mengisi otomatis bila sertifikat tidak mencantumkan tanggal berakhir. Pasal dan masa berlaku pada kolom dasar perlu dicocokkan dengan Ahli K3 / regulasi terbaru perusahaan Anda.</p>
        </>
      )}
    </>
  );
}
