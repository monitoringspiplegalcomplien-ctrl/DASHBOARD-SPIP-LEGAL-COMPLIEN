import { Fragment } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import PrintButton from '@/components/PrintButton';
import P2hTabs from '@/components/P2hTabs';
import { db } from '@/lib/db';
import { fmtDate } from '@/lib/format';
import { tplName } from '@/lib/p2h';
import { P2H_STATUS, p2hTemplate } from '@/lib/p2hTemplates';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
export const metadata = { title: 'Form P2H' };

// Form P2H yang sudah diisi operator, siap dicetak sebagai arsip.
export default async function Page({ params }) {
  const id = Number(params.id);
  if (!Number.isInteger(id) || id < 1) notFound();
  const r = (await db()`
    SELECT l.id, l.tanggal::text AS tgl, l.shift, l.nrp, l.nama, l.meter, l.tpl_key, l.status, l.items, l.catatan,
           to_char(l.created_at AT TIME ZONE 'Asia/Jakarta', 'DD/MM/YYYY HH24:MI') AS dikirim,
           u.slug, u.kode, u.lokasi
      FROM p2h_log l JOIN p2h_unit u ON u.id = l.unit_id WHERE l.id = ${id}`)[0];
  if (!r) notFound();
  const tpl = p2hTemplate(r.tpl_key);
  const S = P2H_STATUS[r.status];
  const items = Array.isArray(r.items) ? r.items : [];
  let lastG = null;
  const lbl = { ok: 'Baik', bad: 'Rusak', na: 'N/A' };

  return (
    <>
      <div className="noprint">
        <P2hTabs />
        <div className="row" style={{ margin: '8px 0' }}>
          <Link className="btn" href={`/admin/p2h?unit=${r.slug}`}>Riwayat unit</Link>
          <PrintButton label="Cetak form" />
        </div>
      </div>
      <article className="card p2h-record">
        <h1 style={{ marginTop: 0 }}>Form P2H: {tplName(r.tpl_key)}</h1>
        <table className="p2h-meta">
          <tbody>
            <tr><th>Kode unit</th><td>{r.kode}</td><th>Tanggal</th><td>{fmtDate(r.tgl)}</td></tr>
            <tr><th>Lokasi</th><td>{r.lokasi || '–'}</td><th>Shift</th><td>{r.shift}</td></tr>
            <tr><th>Nama operator</th><td>{r.nama}</td><th>NRP</th><td>{r.nrp}</td></tr>
            <tr><th>{tpl && tpl.meter ? tpl.meter : 'HM / jam kerja'}</th><td>{r.meter || '–'}</td><th>Dikirim</th><td>{r.dikirim} WIB</td></tr>
            <tr><th>Dasar</th><td colSpan={3}>{tpl ? tpl.ref : '–'}</td></tr>
          </tbody>
        </table>
        <p style={{ margin: '12px 0' }}>Hasil: <span className={`pill ${S.cls}`}>{S.label}</span></p>
        <div className="tscroll">
          <table className="gt-fit">
            <thead><tr><th className="no">No</th><th className="l">Poin pemeriksaan</th><th>Hasil</th><th className="l">Keterangan</th></tr></thead>
            <tbody>
              {items.map((it, i) => {
                const head = it.g !== lastG;
                lastG = it.g;
                return (
                  <Fragment key={i}>
                    {head && <tr className="p2h-grp"><td colSpan={4}>{it.g}</td></tr>}
                    <tr>
                      <td className="no">{i + 1}</td>
                      <td className="l">{it.t}{it.k ? <> <span className="pill bad">Kritis</span></> : null}</td>
                      <td><span className={`pill ${it.r === 'ok' ? 'ok' : it.r === 'bad' ? 'bad' : ''}`}>{lbl[it.r] || it.r}</span></td>
                      <td className="l">{it.n || '–'}</td>
                    </tr>
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        {r.catatan ? <p style={{ marginTop: 12 }}><b>Catatan operator:</b> {r.catatan}</p> : null}
        <p className="muted small" style={{ marginTop: 12 }}>Operator menyatakan sudah memeriksa unit secara langsung dan hasil di atas benar.</p>
        <div className="p2h-sign">
          <div><span>Operator</span><i /><b>{r.nama}</b></div>
          <div><span>Pengawas / verifikator</span><i /><b>&nbsp;</b></div>
        </div>
      </article>
    </>
  );
}
