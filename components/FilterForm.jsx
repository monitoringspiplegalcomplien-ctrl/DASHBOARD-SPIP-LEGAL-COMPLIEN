import { jakartaToday, monthStart, monthEnd, prevMonth } from '@/lib/format';
import { qs } from '@/lib/qs';
import AutoFilter from '@/components/AutoFilter';

// Form filter berbasis GET, dirender di server (tanpa JavaScript di browser).
function Select({ name, label, value, options }) {
  return (
    <label className="field">
      <span>{label}</span>
      <select name={name} defaultValue={value || ''}>
        <option value="">(Semua)</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}

// `full` menambah filter Detail Jenis, Periode, dan Lokasi seperti pada dashboard Tableau.
export default function FilterForm({ f, options, action, period = true, full = false, lastRefresh, children }) {
  const today = jakartaToday();
  const keep = { d: f.d, p: f.p, k: f.k, j: f.j, de: f.de, pr: f.pr, l: f.l };
  const presets = [
    ['Bulan ini', { start: monthStart(today), end: today }],
    ['Bulan lalu', (() => { const m = prevMonth(today); return { start: m.start, end: m.end }; })()],
    ['Tahun ini', { start: `${today.slice(0, 4)}-01-01`, end: today }],
  ];
  return (
    <form className={`card filters${full ? ' tb' : ''}`} method="get" action={action}>
      <div className="filter-grid">
        <Select name="d" label="Distrik" value={f.d} options={options.d} />
        <Select name="p" label="Dept" value={f.p} options={options.p} />
        <Select name="k" label="Kategori SPIP" value={f.k} options={options.k} />
        <Select name="j" label="Jenis" value={f.j} options={options.j} />
        {full && (
          <>
            <Select name="de" label="Detail Jenis" value={f.de} options={options.de || []} />
            <Select name="pr" label="Periode" value={f.pr} options={options.pr || []} />
            <label className="field">
              <span>Lokasi</span>
              <input type="search" name="l" defaultValue={f.l || ''} placeholder="Cari lokasi…" />
            </label>
          </>
        )}
        {period && (
          <>
            <label className="field">
              <span>{full ? 'Start Date' : 'Mulai'}</span>
              <input type="date" name="start" defaultValue={f.start} />
            </label>
            <label className="field">
              <span>{full ? 'End Date' : 'Sampai'}</span>
              <input type="date" name="end" defaultValue={f.end} />
            </label>
          </>
        )}
        {children}
      </div>
      <AutoFilter />
      <div className="row">
        <button className="btn primary" type="submit">
          Terapkan
        </button>
        <a className="btn ghost" href={action}>
          Atur ulang
        </a>
        {period && (
          <span className="row presets noprint" aria-label="Periode cepat">
            {presets.map(([label, r]) => (
              <a key={label} className={`chip${f.start === r.start && f.end === r.end ? ' on' : ''}`} href={`${action}${qs({ ...keep, ...r })}`}>{label}</a>
            ))}
          </span>
        )}
        {lastRefresh ? <span className="muted small tb-refresh">Last refresh: {lastRefresh}</span> : null}
      </div>
    </form>
  );
}
