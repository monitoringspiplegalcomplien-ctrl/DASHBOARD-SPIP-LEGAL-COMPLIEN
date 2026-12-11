'use client';

import { Fragment, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Logos from '@/components/Logos';
import { P2H_SHIFT, P2H_STATUS, p2hStatus } from '@/lib/p2hTemplates';

const Svg = ({ children, size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
const IcCheck = () => <Svg><path d="M5 12.5l4.5 4.5L19 7.5" /></Svg>;
const IcAlert = () => <Svg><path d="M12 4l9 16H3L12 4z" /><path d="M12 10v4" /><path d="M12 17.2v.1" /></Svg>;
const IcMinus = () => <Svg><path d="M6 12h12" /></Svg>;
const IcPin = () => <Svg size={16}><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></Svg>;

const OPTS = [
  { v: 'ok', cls: 'ok', label: 'Baik', Icon: IcCheck },
  { v: 'bad', cls: 'tem', label: 'Rusak', Icon: IcAlert },
  { v: 'na', cls: 'na', label: 'N/A', Icon: IcMinus },
];

const fmtDate = (s) => {
  if (!s) return '–';
  const [y, m, d] = s.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
};

// Form P2H operator untuk satu unit (dibuka dari QR unit).
export default function P2hForm({ unit, tpl, today, yesterday, todayLog }) {
  const items = tpl.items;
  const [ans, setAns] = useState({});
  const [nrp, setNrp] = useState('');
  const [name, setName] = useState('');
  const [date, setDate] = useState(today);
  const [shift, setShift] = useState('');
  const [meter, setMeter] = useState('');
  const [memo, setMemo] = useState('');
  const [declare, setDeclare] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);

  useEffect(() => {
    try {
      setNrp(localStorage.getItem('spip_nrp') || '');
      setName(localStorage.getItem('spip_name') || '');
      setShift(localStorage.getItem('p2h_shift') || '');
    } catch {}
  }, []);

  const total = items.length;
  const answered = items.filter((_, i) => ans[i] && ans[i].r).length;
  const pct = total ? Math.round((answered / total) * 100) : 0;
  const live = useMemo(() => p2hStatus(items.map((q, i) => ({ k: q.k, r: ans[i] && ans[i].r }))), [ans, items]);
  const badCount = items.filter((_, i) => ans[i] && ans[i].r === 'bad').length;

  const pick = (i, v) => setAns((a) => ({ ...a, [i]: { ...(a[i] || {}), r: v } }));
  const note = (i, n) => setAns((a) => ({ ...a, [i]: { ...(a[i] || {}), n } }));
  const allOk = () =>
    setAns((a) => {
      const next = { ...a };
      items.forEach((_, i) => { if (!next[i] || !next[i].r) next[i] = { ...(next[i] || {}), r: 'ok' }; });
      return next;
    });

  function fail(msg, id) {
    setErr(msg);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  async function submit() {
    setErr('');
    const cleanNrp = nrp.trim().toUpperCase();
    if (!/^[A-Z0-9]{4,15}$/.test(cleanNrp)) return fail('NRP wajib diisi: 4 sampai 15 huruf atau angka, tanpa spasi.', 'p2h-who');
    if (name.trim().length < 2) return fail('Nama operator wajib diisi.', 'p2h-who');
    if (!shift) return fail('Pilih shift.', 'p2h-who');
    if (tpl.meter && !/^[0-9][0-9.,]{0,18}$/.test(meter.trim())) return fail(`${tpl.meter} wajib diisi dengan angka.`, 'p2h-who');
    const missing = items.findIndex((_, i) => !(ans[i] && ans[i].r));
    if (missing >= 0) return fail(`Masih ada ${total - answered} poin yang belum dijawab.`, `p2h-q-${missing}`);
    const noNote = items.findIndex((_, i) => ans[i].r === 'bad' && (ans[i].n || '').trim().length < 3);
    if (noNote >= 0) return fail('Jelaskan kerusakan pada setiap poin yang berstatus Rusak.', `p2h-q-${noNote}`);
    if (!declare) return fail('Centang pernyataan di bagian bawah.', 'p2h-declare');

    setBusy(true);
    try {
      const res = await fetch('/api/p2h', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: unit.slug, nrp: cleanNrp, name: name.trim(), date, shift, meter: meter.trim(), declare: true,
          items: items.map((_, i) => ({ r: ans[i].r, n: (ans[i].n || '').trim() })),
          notes: memo.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setErr(data.error || 'Gagal menyimpan. Coba lagi.'); setBusy(false); return; }
      try {
        localStorage.setItem('spip_nrp', cleanNrp);
        localStorage.setItem('spip_name', name.trim());
        localStorage.setItem('p2h_shift', shift);
      } catch {}
      setDone({ status: data.status, rusak: data.rusak, nrp: cleanNrp, name: name.trim(), date, shift, meter: meter.trim() });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setErr('Tidak bisa terhubung. Periksa sinyal lalu coba lagi.');
    }
    setBusy(false);
  }

  function again() {
    setDone(null); setAns({}); setMemo(''); setDeclare(false); setErr(''); setMeter('');
    window.scrollTo({ top: 0 });
  }

  const S = done ? P2H_STATUS[done.status] : null;
  let lastG = null;

  return (
    <div className="ck-page kat-peralatan">
      <header className="ck-hero">
        <div className="ck-wrap">
          <Logos size="sm" />
          <p className="ck-eyebrow">Monitoring SPIP &amp; Legal Compliance · P2H operator</p>
          <p className="ck-kode"><span>Kode unit</span><b>{unit.kode}</b></p>
          <h1 className="ck-title">{tpl.name}</h1>
          <p className="ck-loc"><IcPin /> {unit.lokasi || 'Lokasi belum diisi'}</p>
          {todayLog && (
            <p className={`ck-status ${todayLog.status === 'layak' ? 'is-done' : 'is-todo'}`}>
              P2H hari ini sudah tercatat ({todayLog.shift}, {todayLog.jam}): {P2H_STATUS[todayLog.status]?.label}
            </p>
          )}
          <p className="p2h-back"><Link href="/p2h">Ganti unit</Link></p>
        </div>
      </header>

      <main className="ck-wrap ck-main">
        {done ? (
          <section className="ck-done">
            <div className={`ck-doneicon ${done.status === 'layak' ? 'ok' : 'tem'}`}>{done.status === 'layak' ? <IcCheck /> : <IcAlert />}</div>
            <h2>P2H tersimpan: {S.label}</h2>
            {done.status === 'tidak_layak' ? (
              <p className="p2h-stop"><b>JANGAN OPERASIKAN UNIT INI.</b> Pasang tanda unit rusak dan laporkan ke pengawas atau admin sekarang.</p>
            ) : done.status === 'catatan' ? (
              <p className="muted">{done.rusak} poin rusak tercatat dan menunggu perbaikan. Unit boleh dipakai dengan kewaspadaan, laporkan ke pengawas.</p>
            ) : (
              <p className="muted">Semua poin yang diperiksa dalam kondisi baik. Unit layak dioperasikan.</p>
            )}
            <dl className="ck-summary">
              <div><dt>Unit</dt><dd>{unit.kode} · {tpl.name}</dd></div>
              <div><dt>Tanggal</dt><dd>{fmtDate(done.date)} · {done.shift}</dd></div>
              <div><dt>Nama operator</dt><dd>{done.name}</dd></div>
              <div><dt>NRP</dt><dd>{done.nrp}</dd></div>
              {tpl.meter ? <div><dt>{tpl.meter}</dt><dd>{done.meter || '–'}</dd></div> : null}
            </dl>
            <button type="button" className="ck-btn ghost" onClick={again}>Isi P2H lagi</button>
          </section>
        ) : (
          <>
            <section id="p2h-who" className="ck-card">
              <h2 className="ck-h2">Operator</h2>
              <div className="ck-grid2">
                <label className="ck-field">
                  <span>NRP</span>
                  <input inputMode="text" autoCapitalize="characters" autoComplete="off" placeholder="mis. 12345678" value={nrp} maxLength={15}
                    onChange={(e) => setNrp(e.target.value.toUpperCase().replace(/\s/g, ''))} />
                </label>
                <label className="ck-field">
                  <span>Nama operator</span>
                  <input autoComplete="name" placeholder="Nama lengkap" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
                </label>
                <label className="ck-field">
                  <span>Tanggal P2H</span>
                  <select value={date} onChange={(e) => setDate(e.target.value)}>
                    <option value={today}>Hari ini · {fmtDate(today)}</option>
                    <option value={yesterday}>Kemarin · {fmtDate(yesterday)} (shift malam)</option>
                  </select>
                </label>
                <label className="ck-field">
                  <span>Shift</span>
                  <select value={shift} onChange={(e) => setShift(e.target.value)}>
                    <option value="">Pilih shift</option>
                    {P2H_SHIFT.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </label>
                {tpl.meter ? (
                  <label className="ck-field">
                    <span>{tpl.meter} saat ini</span>
                    <input inputMode="decimal" placeholder="angka pada panel" value={meter} maxLength={20} onChange={(e) => setMeter(e.target.value)} />
                  </label>
                ) : null}
              </div>
            </section>

            <section className="ck-card">
              <div className="ck-list-h">
                <div>
                  <h2 className="ck-h2">Poin P2H</h2>
                  <p className="ck-ref"><b>Dasar:</b> {tpl.ref}</p>
                  <p className="muted small">{answered} dari {total} poin dijawab{badCount ? ` · ${badCount} rusak` : ''}. Poin bertanda <span className="p2h-kr">KRITIS</span> yang rusak berarti unit tidak boleh dioperasikan.</p>
                </div>
                <button type="button" className="ck-link" onClick={allOk}>Isi sisanya Baik</button>
              </div>
              <div className="ck-progress" aria-hidden="true"><i style={{ width: `${pct}%` }} /></div>
              <div className="ck-tbl-wrap">
                <table className="ck-tbl">
                  <thead>
                    <tr>
                      <th className="ck-c-no">No</th>
                      <th className="ck-c-q">Poin pemeriksaan</th>
                      <th className="ck-c-opt ok">Baik</th>
                      <th className="ck-c-opt tem">Rusak</th>
                      <th className="ck-c-opt na">N/A</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((q, i) => {
                      const val = ans[i] && ans[i].r;
                      const head = q.g !== lastG;
                      lastG = q.g;
                      return (
                        <Fragment key={`${tpl.key}-${i}`}>
                          {head && <tr className="p2h-grp"><td colSpan={5}>{q.g}</td></tr>}
                          <tr id={`p2h-q-${i}`} className={`ck-row${val ? ` is-${val === 'bad' ? 'tem' : val}` : ''}`}>
                            <td className="ck-c-no">{i + 1}</td>
                            <td className="ck-c-q">{q.t}{q.k ? <span className="p2h-kr">KRITIS</span> : null}</td>
                            {OPTS.map(({ v, cls, label, Icon }) => (
                              <td key={v} className="ck-c-opt">
                                <button type="button" role="radio" aria-checked={val === v} aria-label={`${label}, poin ${i + 1}`}
                                  className={`ck-opt ${cls}${val === v ? ' on' : ''}`} onClick={() => pick(i, v)}>
                                  <Icon />
                                </button>
                              </td>
                            ))}
                          </tr>
                          {val === 'bad' && (
                            <tr className="ck-row-note">
                              <td className="ck-c-no" />
                              <td colSpan={4}>
                                <textarea className="ck-note" rows={2} maxLength={500} placeholder="Jelaskan kerusakan: bagian yang rusak dan kondisinya"
                                  value={(ans[i] && ans[i].n) || ''} onChange={(e) => note(i, e.target.value)} />
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {answered > 0 && (
              <section className={`p2h-live ${P2H_STATUS[live].cls}`} aria-live="polite">
                <b>{P2H_STATUS[live].label}</b>
                <span>{live === 'tidak_layak' ? 'Ada poin kritis rusak. Jangan operasikan unit, lapor pengawas.' : live === 'catatan' ? 'Ada poin rusak non-kritis. Laporkan untuk perbaikan.' : 'Belum ada poin rusak.'}</span>
              </section>
            )}

            <section className="ck-card">
              <label className="ck-field">
                <span>Catatan umum (opsional)</span>
                <textarea rows={3} maxLength={500} placeholder="Catatan tambahan, mis. unit sudah dilaporkan ke pengawas" value={memo} onChange={(e) => setMemo(e.target.value)} />
              </label>
              <label id="p2h-declare" className="p2h-declare">
                <input type="checkbox" checked={declare} onChange={(e) => setDeclare(e.target.checked)} />
                <span>Saya menyatakan sudah memeriksa unit ini secara langsung dan hasil di atas benar.</span>
              </label>
            </section>

            <section className="ck-submit" aria-label="Kirim P2H">
              <p className="ck-submit-info">{answered}/{total} poin dijawab</p>
              {err && <p className="ck-err" role="alert">{err}</p>}
              <button type="button" className="ck-btn ck-btn-full" disabled={busy} onClick={submit}>{busy ? 'Menyimpan…' : 'Kirim P2H'}</button>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
