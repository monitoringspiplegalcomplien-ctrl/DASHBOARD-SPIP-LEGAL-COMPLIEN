import Link from 'next/link';
import AutoFilter from '@/components/AutoFilter';
import P2hTabs from '@/components/P2hTabs';
import { jakartaToday, fmtDate } from '@/lib/format';
import { loadBoard, loadHistory, p2hParams, tplName } from '@/lib/p2h';
import { P2H_STATUS, P2H_TEMPLATES } from '@/lib/p2hTemplates';
import { db } from '@/lib/db';
import { qs } from '@/lib/qs';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
export const metadata = { title: 'Hasil P2H' };

const pill = (s) => {
  if (s === 'belum') return <span className="pill bad">Belum P2H</span>;
  const m = P2H_STATUS[s];
  return <span className={`pill ${m.cls}`}>{m.label}</span>;
};

export default async function Page({ searchParams }) {
  const p = p2hParams(searchParams || {});
  const today = jakartaToday();
  const day = p.tgl || today;
  let board = { rows: [], kpi: { total: 0, sudah: 0, belum: 0, layak: 0, catatan: 0, tidak: 0 } };
  let hist = [];
  let unit = null;
  let setupErr = false;
  try {
    if (p.unit) {
      unit = (await db()`SELECT id, slug, kode, tpl_key, lokasi FROM p2h_unit WHERE slug = ${p.unit}`)[0] || null;
      hist = await loadHistory({ unit: p.unit, limit: 200 });
    } else {
      [board, hist] = await Promise.all([
        loadBoard({ tgl: day, j: p.j, h: p.h, q: p.q }),
        loadHistory({ tgl: p.tgl, j: p.j, h: p.h, q: p.q, limit: 100 }),
      ]);
    }
  } catch (e) {
    setupErr = true;
  }
  const k = board.kpi;
  const patuh = k.total ? Math.round((k.sudah / k.total) * 100) : 0;

  return (
    <>
      <div className="page-h">
        <h1>P2H operator</h1>
        <p className="muted">Hasil Pemeriksaan dan Perawatan Harian per unit. Operator mengisi lewat QR di unit atau halaman /p2h.</p>
      </div>
      <P2hTabs />
      {setupErr && <div className="card empty"><p className="muted">Tabel P2H belum siap. Muat ulang halaman ini setelah aplikasi dijalankan ulang, atau jalankan db/migrations/008-p2h.sql.</p></div>}

      {unit ? (
        <>
          <div className="card">
            <div className="row spread">
              <div>
                <h2 style={{ margin: 0 }}>{unit.kode} · {tplName(unit.tpl_key)}</h2>
                <p className="muted small">{unit.lokasi || 'Lokasi belum diisi'} · {hist.length} P2H tercatat</p>
              </div>
              <div className="row">
                <Link className="btn" href="/admin/p2h">Kembali ke papan</Link>
                <Link className="btn" href={`/p2h/${unit.slug}`} target="_blank">Buka form P2H</Link>
              </div>
            </div>
          </div>
          <HistoryTable rows={hist} showUnit={false} />
        </>
      ) : (
        <>
          <form className="card filters" method="get" action="/admin/p2h">
            <div className="filter-grid">
              <label className="field"><span>Tanggal papan status (kosong = hari ini)</span><input type="date" name="tgl" defaultValue={p.tgl} max={today} /></label>
              <label className="field"><span>Jenis alat</span>
                <select name="j" defaultValue={p.j}>
                  <option value="">(Semua)</option>
                  {P2H_TEMPLATES.map((t) => <option key={t.key} value={t.key}>{t.name}</option>)}
                </select>
              </label>
              <label className="field"><span>Status</span>
                <select name="h" defaultValue={p.h}>
                  <option value="">(Semua)</option>
                  <option value="belum">Belum P2H</option>
                  <option value="layak">Layak operasi</option>
                  <option value="catatan">Layak dengan catatan</option>
                  <option value="tidak_layak">Tidak layak operasi</option>
                </select>
              </label>
              <label className="field"><span>Cari</span><input type="search" name="q" defaultValue={p.q} placeholder="kode unit, lokasi, operator…" /></label>
            </div>
            <AutoFilter />
            <noscript><button className="btn primary">Terapkan</button></noscript>
          </form>

          <section className="kpis kpis5">
            <div className="tile" style={{ '--tc': 'var(--c-plan)' }}><div className="tile-l">Unit terdaftar</div><div className="tile-v">{k.total}</div><div className="tile-s">{fmtDate(day)}</div></div>
            <div className="tile" style={{ '--tc': '#0d9488' }}><div className="tile-l">Sudah P2H</div><div className="tile-v">{k.sudah}<span className="tile-pct">{patuh}%</span></div><div className="tile-s">kepatuhan hari ini</div><div className="fu-meter" aria-hidden="true"><i style={{ width: `${patuh}%` }} /></div></div>
            <div className="tile" style={{ '--tc': 'var(--c-belum)' }}><div className="tile-l">Belum P2H</div><div className="tile-v">{k.belum}</div><div className="tile-s">perlu dihubungi</div></div>
            <div className="tile" style={{ '--tc': '#f59e0b' }}><div className="tile-l">Layak dengan catatan</div><div className="tile-v">{k.catatan}</div><div className="tile-s">ada poin rusak ringan</div></div>
            <div className="tile" style={{ '--tc': '#c62828' }}><div className="tile-l">Tidak layak operasi</div><div className="tile-v">{k.tidak}</div><div className="tile-s">poin kritis rusak</div></div>
          </section>

          <h2 className="sec">Status unit {fmtDate(day)}</h2>
          {board.rows.length ? (
            <div className="tscroll">
              <table className="gt-fit">
                <thead>
                  <tr><th className="l">Kode unit</th><th className="l">Jenis alat</th><th className="l">Lokasi</th><th>Status</th><th className="l">Nama operator</th><th>NRP</th><th>HM / jam kerja</th><th>Shift</th><th>Jam</th><th>Poin rusak</th><th>Aksi</th></tr>
                </thead>
                <tbody>
                  {board.rows.map((r) => (
                    <tr key={r.id}>
                      <td className="l nowrap"><b>{r.kode}</b></td>
                      <td className="l">{tplName(r.tpl_key)}</td>
                      <td className="l">{r.lokasi || '–'}</td>
                      <td>{pill(r.status)}</td>
                      <td className="l">{r.nama ? <b>{r.nama}</b> : '–'}</td>
                      <td className="nowrap">{r.nrp || '–'}</td>
                      <td className="nowrap">{r.meter || '–'}</td>
                      <td>{r.shift || '–'}{r.kali > 1 ? <><br /><span className="muted small">{r.kali}× kirim</span></> : null}</td>
                      <td>{r.jam || '–'}</td>
                      <td>{r.status === 'belum' ? '–' : r.rusak}</td>
                      <td className="nowrap">
                        {r.lid ? <Link className="btn sm" href={`/admin/p2h/f/${r.lid}`}>Form</Link> : null}{' '}
                        <Link className="btn sm" href={`/admin/p2h${qs({ unit: r.slug })}`}>Riwayat</Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="card empty"><p className="muted">Belum ada unit P2H. Daftarkan unit di tab <Link href="/admin/p2h/unit">Unit dan QR P2H</Link>.</p></div>
          )}

          <h2 className="sec">Riwayat P2H {p.tgl ? fmtDate(p.tgl) : '(100 terbaru)'}</h2>
          <HistoryTable rows={hist} showUnit />
        </>
      )}
    </>
  );
}

function HistoryTable({ rows, showUnit }) {
  if (!rows.length) return <div className="card empty"><p className="muted">Belum ada P2H yang tercatat.</p></div>;
  return (
    <div className="tscroll">
      <table className="gt-fit">
        <thead>
          <tr><th className="l">Tanggal</th><th>Shift</th><th>Jam</th>{showUnit ? <><th className="l">Kode unit</th><th className="l">Jenis alat</th></> : null}<th className="l">Nama operator</th><th>NRP</th><th>HM / jam kerja</th><th>Status</th><th>Poin rusak</th><th className="l">Catatan</th><th>Aksi</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="l nowrap">{fmtDate(r.tgl)}</td>
              <td>{r.shift}</td>
              <td>{r.jam}</td>
              {showUnit ? <><td className="l nowrap"><b>{r.kode}</b></td><td className="l">{tplName(r.tpl_key)}</td></> : null}
              <td className="l"><b>{r.nama}</b></td>
              <td className="nowrap">{r.nrp}</td>
              <td className="nowrap">{r.meter || '–'}</td>
              <td>{pill(r.status)}</td>
              <td>{r.rusak}</td>
              <td className="l">{r.catatan || '–'}</td>
              <td className="nowrap"><Link className="btn sm" href={`/admin/p2h/f/${r.id}`}>Form</Link></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
