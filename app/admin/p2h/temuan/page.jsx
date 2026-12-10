import Link from 'next/link';
import AutoFilter from '@/components/AutoFilter';
import FindingAction from '@/components/FindingAction';
import P2hTabs from '@/components/P2hTabs';
import { fmtDate, fmtDays } from '@/lib/format';
import { loadP2hTemuan } from '@/lib/p2h';
import { P2H_BY_KEY, P2H_TEMPLATES } from '@/lib/p2hTemplates';
import { qs } from '@/lib/qs';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
export const metadata = { title: 'Temuan P2H' };

const PAGE = 40;
const one = (v) => (Array.isArray(v) ? v[0] : v) || '';
const dt = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');
const num = (v) => (v == null ? '–' : `${String(v).replace('.', ',')} hari`);

export default async function Page({ searchParams }) {
  const sp = searchParams || {};
  const f = {
    j: P2H_BY_KEY[one(sp.j)] ? one(sp.j) : '',
    st: ['menunggu', 'progres', 'selesai', 'terbuka', 'kritis'].includes(one(sp.st)) ? one(sp.st) : '',
    q: one(sp.q).trim().slice(0, 60),
    start: dt(one(sp.start)),
    end: dt(one(sp.end)),
  };
  const page = Math.max(1, parseInt(one(sp.page), 10) || 1);
  let data = null;
  try {
    data = await loadP2hTemuan(f);
  } catch {
    data = null;
  }
  const pages = data ? Math.max(1, Math.ceil(data.detail.length / PAGE)) : 1;
  const rows = data ? data.detail.slice((page - 1) * PAGE, page * PAGE) : [];
  const P = (n) => (data && data.total ? `${((n / data.total) * 100).toFixed(1).replace('.', ',')}%` : '0%');

  return (
    <>
      <div className="page-h">
        <h1>Temuan P2H</h1>
        <p className="muted">Poin yang dinyatakan rusak oleh operator saat P2H. Catat progres dan closing untuk mengukur lead time perbaikan.</p>
      </div>
      <P2hTabs />
      <form className="card filters" method="get" action="/admin/p2h/temuan">
        <div className="filter-grid">
          <label className="field"><span>Mulai</span><input type="date" name="start" defaultValue={f.start} /></label>
          <label className="field"><span>Sampai</span><input type="date" name="end" defaultValue={f.end} /></label>
          <label className="field"><span>Jenis alat</span>
            <select name="j" defaultValue={f.j}>
              <option value="">(Semua)</option>
              {P2H_TEMPLATES.map((t) => <option key={t.key} value={t.key}>{t.name}</option>)}
            </select>
          </label>
          <label className="field"><span>Status</span>
            <select name="st" defaultValue={f.st}>
              <option value="">Semua</option>
              <option value="kritis">Kritis belum closing (unit tidak layak)</option>
              <option value="terbuka">Belum closing (menunggu + progres)</option>
              <option value="menunggu">Menunggu (belum ada progres)</option>
              <option value="progres">Progres perbaikan</option>
              <option value="selesai">Closing</option>
            </select>
          </label>
          <label className="field"><span>Cari</span><input type="search" name="q" defaultValue={f.q} placeholder="kode unit, poin, operator…" /></label>
        </div>
        <AutoFilter />
        <noscript><button className="btn primary">Terapkan</button></noscript>
      </form>

      {!data && <div className="card empty"><p className="muted">Tabel P2H belum siap. Muat ulang halaman ini setelah aplikasi dijalankan ulang, atau jalankan db/migrations/008-p2h.sql.</p></div>}

      {data && (
        <>
          <section className="kpis kpis5">
            <div className="tile" style={{ '--tc': 'var(--c-tem)' }}><div className="tile-l">Total temuan</div><div className="tile-v">{data.total}</div><div className="tile-s">{data.unitCount} unit terdampak</div></div>
            <div className="tile" style={{ '--tc': '#c62828' }}><div className="tile-l">Kritis belum closing</div><div className="tile-v">{data.kritisTerbuka}</div><div className="tile-s">unit tidak boleh dioperasikan</div></div>
            <div className="tile" style={{ '--tc': 'var(--c-belum)' }}><div className="tile-l">Menunggu</div><div className="tile-v">{data.menunggu}<span className="tile-pct">{P(data.menunggu)}</span></div><div className="tile-s">belum ada progres</div></div>
            <div className="tile" style={{ '--tc': '#f59e0b' }}><div className="tile-l">Progres</div><div className="tile-v">{data.progres}<span className="tile-pct">{P(data.progres)}</span></div><div className="tile-s">sedang diperbaiki</div></div>
            <div className="tile" style={{ '--tc': '#0d9488' }}><div className="tile-l">Closing</div><div className="tile-v">{data.closing}<span className="tile-pct">{P(data.closing)}</span></div><div className="tile-s">rata-rata lead time {num(data.lead.total)}</div></div>
          </section>

          {!data.total && <div className="card empty"><p className="muted">Tidak ada temuan P2H pada filter ini.</p></div>}

          {data.total > 0 && (
            <>
              <h2 className="sec">Poin rusak tersering</h2>
              <div className="tscroll">
                <table className="gt-fit">
                  <thead><tr><th className="no">No</th><th className="l">Poin</th><th className="l">Jenis alat</th><th>Jumlah</th><th>Unit</th><th>Terbuka</th><th>Terakhir</th></tr></thead>
                  <tbody>
                    {data.poinRank.map((g) => (
                      <tr key={`${g.rank}-${g.label}`}>
                        <td className="no">{g.rank}</td><td className="l"><b>{g.label}</b></td><td className="l">{g.item}</td>
                        <td><b>{g.jumlah}</b></td><td>{g.unit}</td><td>{g.terbuka}</td><td className="nowrap">{fmtDate(g.terakhir)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <h2 className="sec">Daftar temuan ({data.detail.length})</h2>
              <div className="tscroll">
                <table className="gt-fit">
                  <thead>
                    <tr>
                      <th className="no">No</th><th className="l">Tanggal</th><th className="l">Kode unit</th><th className="l">Jenis alat</th>
                      <th className="l">Poin rusak</th><th className="l">Keterangan</th><th className="l">Nama operator</th><th>NRP</th>
                      <th className="l">Lead time</th><th>Status</th><th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, i) => (
                      <tr key={r.fid}>
                        <td className="no">{(page - 1) * PAGE + i + 1}</td>
                        <td className="l nowrap">{fmtDate(r.tgl)}<br /><span className="muted small">{r.shift}</span></td>
                        <td className="l nowrap"><b>{r.kode}</b></td>
                        <td className="l">{r.item}</td>
                        <td className="l">{r.poin}{r.kritis ? <> <span className="pill bad">Kritis</span></> : null}</td>
                        <td className="l">{r.ket || '–'}</td>
                        <td className="l"><b>{r.pemeriksa}</b></td>
                        <td className="nowrap">{r.nrp}</td>
                        <td className="lt-cell">
                          <div>Ke progres: <b>{fmtDays(r.lt_progres)}</b></div>
                          <div>Progres → closing: <b>{fmtDays(r.lt_closing)}</b></div>
                          <div className="lt-tot">{r.status === 'closing' ? 'Total' : 'Berjalan'}: <b>{r.status === 'closing' ? fmtDays(r.lt_total) : fmtDays(r.umur)}</b></div>
                        </td>
                        <td className="nowrap">
                          <span className={`pill ${r.status === 'closing' ? 'ok' : r.status === 'progres' ? 'prog' : 'warn'}`}>{r.status === 'closing' ? 'Closing' : r.status === 'progres' ? 'Progres' : 'Menunggu'}</span>
                          {r.status === 'closing' && r.tgl_closing ? <><br /><span className="muted small">{fmtDate(r.tgl_closing)}</span></> : null}
                        </td>
                        <td className="nowrap">
                          <FindingAction endpoint="/api/admin/p2h-log"
                            f={{ fid: r.fid, status: r.status, tgl: r.tgl, poin: r.poin, ket: r.ket, kode: r.kode, item: r.item, logs: r.logs, lt_progres: r.lt_progres, lt_closing: r.lt_closing, lt_total: r.lt_total, umur: r.umur, tgl_closing: r.tgl_closing }} />{' '}
                          <Link className="btn sm" href={`/admin/p2h/f/${r.fid.split(':')[0]}`}>Form</Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="pager">
                {page > 1 ? <Link className="btn" href={`/admin/p2h/temuan${qs({ ...f, page: page - 1 })}`}>Sebelumnya</Link> : <span />}
                <span className="muted small">Halaman {page} dari {pages}</span>
                {page < pages ? <Link className="btn" href={`/admin/p2h/temuan${qs({ ...f, page: page + 1 })}`}>Berikutnya</Link> : <span />}
              </div>
            </>
          )}
        </>
      )}
    </>
  );
}
