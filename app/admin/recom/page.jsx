import Link from 'next/link';
import AutoFilter from '@/components/AutoFilter';
import RecomAction from '@/components/RecomAction';
import { fmtDate } from '@/lib/format';
import { loadRecom, loadRecomUnit, recomParams } from '@/lib/recom';
import { RECOM_PILL, RECOM_TIPE, recomStatus, sisaText, tipeName } from '@/lib/recomShared';
import { qs } from '@/lib/qs';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
export const metadata = { title: 'Commissioning dan Re-commissioning' };

const pct = (n, t) => (t ? `${((n / t) * 100).toFixed(1).replace('.', ',')}%` : '0%');

export default async function Page({ searchParams }) {
  const f = recomParams(searchParams || {});
  let data = null; let detail = null;
  try {
    data = await loadRecom(f);
    if (f.unit) detail = await loadRecomUnit(f.unit);
  } catch {
    data = null;
  }
  const k = data && data.kpi;
  const masalah = k ? k.exp + k.belum : 0;
  const tiles = k ? [
    ['Total unit', k.total, `${k.pct}% sudah recom dan berlaku`, 'var(--c-plan)', ''],
    ['Berlaku', k.ok, 'sisa lebih dari 60 hari', '#0d9488', 'ok'],
    ['Segera habis', k.soon, '60 hari atau kurang', '#f59e0b', 'soon'],
    ['Expired', k.exp, 'perlu re-commissioning ulang', '#dc2626', 'exp'],
    ['Belum recom', k.belum, 'belum ada hasil recom', '#7f1d1d', 'belum'],
  ] : [];

  return (
    <>
      <div className="page-h row spread">
        <div>
          <h1>Commissioning dan Re-commissioning unit</h1>
          <p className="muted">Masa berlaku dihitung dari tanggal lulus (atau tanggal recom) ditambah 6 bulan per semester; dapat diubah per unit. Unit Scrap dan Mutasi tidak dihitung.</p>
        </div>
      </div>

      {!data && <div className="card empty"><p className="muted">Tabel recom belum siap. Muat ulang halaman ini setelah aplikasi dijalankan ulang, atau jalankan db/migrations/011-recom.sql.</p></div>}

      {data && (
        <>
          {masalah > 0 && (
            <div className="card kal-warn noprint" role="alert">
              <div><b>{masalah} unit</b> belum recom atau sudah expired ({k.belum} belum, {k.exp} expired).</div>
              <Link className="btn primary" href="/admin/recom?st=masalah">Lihat unitnya</Link>
            </div>
          )}
          <div className="kpis kpis5">
            {tiles.map(([l, v, s, c, key]) => (
              <Link key={l} className={`tile tile-link${f.st === key && key ? ' on' : ''}`} style={{ '--tc': c }} href={`/admin/recom${qs({ st: key && f.st !== key ? key : '', area: f.area, tipe: f.tipe, q: f.q })}`}>
                <div className="tile-l">{l}</div>
                <div className="tile-v">{v}{key ? <span className="tile-pct">{pct(v, k.total)}</span> : null}</div>
                <div className="tile-s">{s}</div>
              </Link>
            ))}
          </div>

          <h2 className="sec">Ringkasan per area</h2>
          <div className="tscroll">
            <table className="gt-fit">
              <thead><tr><th className="l">Area</th><th>Total</th><th>Berlaku</th><th>Segera habis</th><th>Expired</th><th>Belum recom</th><th>Scrap</th><th>Lainnya</th><th>Temuan open</th><th>Progress</th><th>Closed</th><th>% sudah recom</th></tr></thead>
              <tbody>
                {data.areas.map((a) => (
                  <tr key={a.area}>
                    <td className="l"><Link href={`/admin/recom${qs({ area: a.area })}`}>{a.area || '(tanpa area)'}</Link></td>
                    <td>{a.total}</td><td>{a.ok}</td><td>{a.soon}</td><td>{a.exp}</td><td>{a.belum}</td><td>{a.scrap}</td><td>{a.lain}</td>
                    <td>{a.open}</td><td>{a.prog}</td><td>{a.closed}</td>
                    <td><b>{pct(a.ok + a.soon, Math.max(a.total - a.scrap - a.lain, 0))}</b></td>
                  </tr>
                ))}
                {!data.areas.length && <tr><td colSpan={12} className="muted" style={{ padding: 18 }}>Belum ada unit. Impor atau tambah unit lewat menu Data & Excel.</td></tr>}
              </tbody>
            </table>
          </div>

          <form className="card filters" method="get" action="/admin/recom">
            <div className="filter-grid">
              <label className="field"><span>Area</span>
                <select name="area" defaultValue={f.area}>
                  <option value="">(Semua)</option>
                  {data.areas.map((a) => <option key={a.area} value={a.area}>{a.area}</option>)}
                </select>
              </label>
              <label className="field"><span>Status</span>
                <select name="st" defaultValue={f.st}>
                  <option value="">Semua</option>
                  <option value="masalah">Expired + belum recom</option>
                  <option value="ok">Berlaku</option><option value="soon">Segera habis</option><option value="exp">Expired</option><option value="belum">Belum recom</option>
                  <option value="scrap">Scrap</option><option value="mutasi">Mutasi</option><option value="standby">Standby</option><option value="breakdown">Breakdown</option>
                </select>
              </label>
              <label className="field"><span>Jenis</span>
                <select name="tipe" defaultValue={f.tipe}>
                  <option value="">(Semua)</option>
                  {RECOM_TIPE.map((t) => <option key={t.key} value={t.key}>{t.name}</option>)}
                </select>
              </label>
              <label className="field"><span>Cari</span><input type="search" name="q" defaultValue={f.q} placeholder="kode unit, merk, perusahaan, periode…" /></label>
            </div>
            <AutoFilter />
            <noscript><button className="btn primary">Terapkan</button></noscript>
          </form>

          <h2 className="sec">Daftar unit ({data.rows.length})</h2>
          <div className="tscroll uji-list">
            <table>
              <thead>
                <tr>
                  <th className="no">No</th><th>Kode unit</th><th>Merk / model</th><th>Perusahaan</th><th>Area</th><th>Jenis</th><th>Periode</th><th>KM / HM</th>
                  <th>Tgl recom</th><th>Tgl lulus</th><th>Berlaku sampai</th><th>Sisa</th><th>Status</th><th>Temuan open / closed</th><th>E-DRIVE</th><th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r, i) => (
                  <tr key={r.id} className={r.st.key === 'exp' || r.st.key === 'belum' ? 'uji-row-exp' : r.st.key === 'soon' ? 'uji-row-soon' : ['scrap', 'mutasi'].includes(r.st.key) ? 'muted' : ''}>
                    <td className="no">{i + 1}</td>
                    <td className="nowrap"><b>{r.kode}</b></td>
                    <td>{r.merk || '–'}</td><td>{r.perusahaan || '–'}</td><td>{r.area || '–'}</td>
                    <td>{r.log_id ? tipeName(r.tipe) : '–'}</td><td>{r.periode || '–'}</td>
                    <td>{r.hm != null ? r.hm.toLocaleString('id-ID') : '–'}</td>
                    <td>{r.tgl_recom ? fmtDate(r.tgl_recom) : '–'}</td><td>{r.tgl_lulus ? fmtDate(r.tgl_lulus) : '–'}</td>
                    <td><b>{r.berlaku_sampai ? fmtDate(r.berlaku_sampai) : '–'}</b></td>
                    <td className="nowrap">{r.berlaku_sampai && r.st.days !== null ? sisaText(r.st.days) : '–'}</td>
                    <td><span className={`pill ${RECOM_PILL[r.st.key] || ''}`}>{r.st.label}</span></td>
                    <td>{r.open_n + r.prog_n + r.closed_n ? <Link href={`/admin/recom${qs({ ...f, unit: r.id })}#detail`}>{r.open_n + r.prog_n} / {r.closed_n}</Link> : '–'}</td>
                    <td>{r.e_drive ? fmtDate(r.e_drive) : '–'}</td>
                    <td className="nowrap"><RecomAction unit={r} areas={data.areas.map((a) => a.area)} /></td>
                  </tr>
                ))}
                {!data.rows.length && <tr><td colSpan={16} className="muted" style={{ padding: 18 }}>Tidak ada unit pada filter ini.</td></tr>}
              </tbody>
            </table>
          </div>

          {detail && (
            <section id="detail" className="card">
              <div className="row spread"><h2 style={{ margin: 0 }}>{detail.unit.kode} · {detail.unit.merk || ''} <span className="muted small">{detail.unit.area}</span></h2><Link className="btn sm" href={`/admin/recom${qs({ ...f, unit: '' })}`}>Tutup</Link></div>
              {detail.logs.map((l) => {
                const st = recomStatus(l.status_recom, l.berlaku_sampai, data.today);
                const dv = detail.devs.filter((x) => x.log_id === l.id);
                return (
                  <div key={l.id} style={{ marginTop: 12 }}>
                    <p><b>{tipeName(l.tipe)}{l.periode ? ` · ${l.periode}` : ''}</b> <span className={`pill ${RECOM_PILL[st.key] || ''}`}>{st.label}</span> · recom {l.tgl_recom ? fmtDate(l.tgl_recom) : '–'} · lulus {l.tgl_lulus ? fmtDate(l.tgl_lulus) : '–'} · berlaku sampai {l.berlaku_sampai ? fmtDate(l.berlaku_sampai) : '–'}</p>
                    {dv.length ? (
                      <div className="tscroll"><table className="gt-fit">
                        <thead><tr><th className="no">No</th><th className="l">Deviasi</th><th>Kode bahaya</th><th>PIC</th><th>Follow up</th></tr></thead>
                        <tbody>{dv.map((x, i) => <tr key={x.id}><td className="no">{i + 1}</td><td className="l">{x.deviasi}</td><td>{x.kode_bahaya || '–'}</td><td>{x.pic || '–'}</td><td>{x.follow_up}</td></tr>)}</tbody>
                      </table></div>
                    ) : <p className="muted small">Tidak ada deviasi tercatat.</p>}
                  </div>
                );
              })}
            </section>
          )}
        </>
      )}
    </>
  );
}
