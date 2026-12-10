import Link from 'next/link';
import FilterForm from '@/components/FilterForm';
import KatBadge from '@/components/KatBadge';
import HBars from '@/components/HBars';
import GroupedBars, { Legend, valuesOf } from '@/components/GroupedBars';
import { db } from '@/lib/db';
import { parseFilters, statsBy, filterOptions, rollup } from '@/lib/stats';
import { fmt, pct, achClass } from '@/lib/format';
import { KATEGORI, KATEGORI_ORDER } from '@/lib/spip';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
export const metadata = { title: 'Dashboard Summary SPIP' };

function Panel({ title, children }) {
  return (
    <section className="tb-panel">
      <h2 className="tb-panel-h">{title}</h2>
      <div className="tb-panel-b">{children}</div>
    </section>
  );
}

export default async function Page({ searchParams }) {
  const f = parseFilters(searchParams);
  // Satu query terinci, lalu dijumlahkan di server menjadi total, per kategori, dan per jenis.
  const [options, byDetail, meta] = await Promise.all([
    filterOptions(),
    statsBy(f, ['kategori', 'jenis', 'detail']),
    db()`SELECT COUNT(*)::int AS n,
                to_char(MAX(updated_at) AT TIME ZONE 'Asia/Jakarta', 'DD/MM/YYYY HH24:MI:SS') AS refreshed
           FROM assets`,
  ]);
  const totalRows = rollup(byDetail, []);
  const byKat = rollup(byDetail, ['kategori']);
  const byJenis = rollup(byDetail, ['kategori', 'jenis']);
  const total = totalRows[0] || { plan: 0, sudah: 0, tem: 0, fu: 0, belum: 0, tanpa: 0, bfu: 0, ach: 0 };

  if (!meta[0].n) {
    return (
      <>
      <header className="tb-banner">
        <h1>Dashboard Summary SPIP</h1>
      </header>
      <div className="card empty">
        <h1>Belum ada data aset</h1>
        <p className="muted">Tambahkan aset langsung di aplikasi lewat menu Mapping (terkunci kata sandi). Setiap aset otomatis mendapat link dan QR sendiri.</p>
        <div className="row" style={{ justifyContent: 'center' }}>
          <Link className="btn primary" href="/admin/import?tab=mapping">Tambah aset langsung</Link>
          <Link className="btn ghost" href="/admin/import">Atau impor dari Excel</Link>
        </div>
      </div>
      </>
    );
  }

  const katGroups = [...byKat]
    .sort((x, y) => KATEGORI_ORDER.indexOf(x.kategori) - KATEGORI_ORDER.indexOf(y.kategori))
    .map((r) => ({ key: r.kategori, label: r.kategori || '(tanpa kategori)', values: valuesOf(r) }));
  katGroups.push({ key: '__total', label: 'Grand Total', values: valuesOf(total) });

  const jenisRows = [...byJenis].sort((x, y) => y.plan - x.plan);
  const detailAll = [...byDetail].filter((r) => !f.j || r.jenis === f.j).sort((x, y) => y.plan - x.plan);

  // Jenis dan detail jenis dipisah per kategori, supaya tiap grafik cukup lebar dan seluruh batang terlihat.
  const perKat = KATEGORI_ORDER.map((k) => {
    const jr = jenisRows.filter((r) => r.kategori === k);
    const dr = detailAll.filter((r) => r.kategori === k);
    return {
      k,
      sum: byKat.find((r) => r.kategori === k),
      jenis: jr.map((r) => ({ key: `${r.kategori}|${r.jenis}`, label: r.jenis || '(tanpa jenis)', values: valuesOf(r) })),
      detail: dr.map((r) => ({ key: `${r.kategori}|${r.jenis}|${r.detail}`, label: r.detail || r.jenis || '(tanpa detail)', values: valuesOf(r) })),
    };
  }).filter((x) => x.jenis.length || x.detail.length);

  return (
    <>
      <header className="tb-banner">
        <h1>Dashboard Summary SPIP</h1>
      </header>

      <FilterForm f={f} options={options} action="/admin" full lastRefresh={meta[0].refreshed} />

      <Panel title="Implementasi Kategori SPIP">
        <GroupedBars groups={katGroups} />
      </Panel>
      <Legend />

      {perKat.map(({ k, sum, jenis, detail }) => (
        <section key={k} className={`cat-block kat-${KATEGORI[k].key}`}>
          <header className="cat-head">
            <h2><KatBadge kategori={k} /> <span>{KATEGORI[k].label}</span> <small className="muted">{KATEGORI[k].short}</small></h2>
            {sum ? (
              <div className="cat-ach">
                <b className={`ach ${achClass(sum.ach)}`}>{pct(sum.ach)}</b>
                <span className="muted small">{fmt(sum.sudah)} dari {fmt(sum.plan)} plan</span>
              </div>
            ) : null}
          </header>
          <div className={`cat-grid${detail.length > 9 ? ' wide' : ''}`}>
            <Panel title={`Implementasi Jenis SPIP · ${k}`}>
              <GroupedBars groups={jenis} />
            </Panel>
            <Panel title={`Implementasi Detail Jenis SPIP · ${k}`}>
              <HBars groups={detail} />
            </Panel>
          </div>
        </section>
      ))}
    </>
  );
}
