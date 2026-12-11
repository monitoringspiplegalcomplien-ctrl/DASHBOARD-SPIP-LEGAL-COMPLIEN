'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import * as XLSX from 'xlsx';
import { MASA_DEFAULT, RECOM_TIPE, hitungBerlaku, parseRecomSheets, recomStatus } from '@/lib/recomShared';

const fd = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '–');
const BATCH = 150;

// Impor Excel monitoring Commissioning / Re-commissioning (satu sheet per area), dengan pratinjau sebelum disimpan.
export default function RecomImport() {
  const router = useRouter();
  const ref = useRef(null);
  const [units, setUnits] = useState([]);
  const [info, setInfo] = useState([]);
  const [fname, setFname] = useState('');
  const [tipe, setTipe] = useState('recommissioning');
  const [periode, setPeriode] = useState('');
  const [bulan, setBulan] = useState(MASA_DEFAULT);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [ask, setAsk] = useState(false);
  const [pw, setPw] = useState('');
  const [prog, setProg] = useState('');
  const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);

  async function onFile(e) {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    setBusy(true);
    try {
      const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' });
      const sheets = wb.SheetNames.map((name) => ({ name, rows: XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: true, defval: '' }) }));
      const { units: got, info: inf, dupes } = parseRecomSheets(sheets);
      if (!got.length) { setMsg({ type: 'err', text: 'Kolom "CODE NO KPP" dan "Deviasi" tidak ditemukan. Pakai file monitoring recommissioning (satu sheet per area).' }); setBusy(false); return; }
      setUnits(got); setInfo(inf); setFname(f.name);
      const m = f.name.replace(/_/g, ' ').match(/semester\s+(I{1,2}|1|2)\s+(\d{4})/i);
      if (m && !periode) setPeriode(`Semester ${/^(1|i)$/i.test(m[1]) ? 'I' : 'II'} ${m[2]}`);
      setMsg({ type: 'ok', text: `${got.length} unit dari ${inf.filter((x) => !x.skipped).length} sheet dibaca${dupes ? ` (${dupes} kode ganda dilewati)` : ''}. Periksa ringkasan, lalu simpan.` });
    } catch {
      setMsg({ type: 'err', text: 'File tidak bisa dibaca. Pakai .xlsx atau .xls.' });
    }
    setBusy(false);
  }

  const rows = units.map((u) => ({ ...u, berlaku: hitungBerlaku(u.status, u.tgl_recom, u.tgl_lulus, bulan) }));
  const withSt = rows.map((u) => ({ ...u, st: recomStatus(u.status, u.berlaku, today) }));
  const count = (k) => withSt.filter((u) => u.st.key === k).length;
  const devs = rows.reduce((a, u) => a + u.devs.length, 0);

  async function save(unlockFirst) {
    setBusy(true); setMsg({ type: '', text: '' });
    try {
      if (unlockFirst) {
        const u = await fetch('/api/admin/unlock', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: pw }) });
        const ud = await u.json().catch(() => ({}));
        if (!u.ok) { setMsg({ type: 'err', text: ud.error || 'Kata sandi salah.' }); setBusy(false); return; }
        setAsk(false); setPw('');
      }
      for (let i = 0; i < units.length; i += BATCH) {
        setProg(`Menyimpan ${Math.min(i + BATCH, units.length)} dari ${units.length} unit…`);
        const res = await fetch('/api/admin/recom', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ act: 'import', tipe, periode, bulan, units: units.slice(i, i + BATCH) }),
        });
        const d = await res.json().catch(() => ({}));
        if (res.status === 423) { setAsk(true); setBusy(false); setProg(''); return; }
        if (!res.ok) throw new Error(d.error || 'Gagal menyimpan.');
      }
      setProg('');
      setMsg({ type: 'ok', text: `${units.length} unit dan ${devs} temuan deviasi tersimpan.` });
      setUnits([]); setInfo([]);
      router.refresh();
      setTimeout(() => router.push('/admin/recom'), 900);
    } catch (e) {
      setProg('');
      setMsg({ type: 'err', text: e.message });
    }
    setBusy(false);
  }

  return (
    <div className="card">
      <div className="row">
        <button type="button" className="btn primary" disabled={busy} onClick={() => ref.current && ref.current.click()}>Pilih file Excel</button>
        <input ref={ref} type="file" accept=".xlsx,.xls" hidden onChange={onFile} />
        {fname && <span className="muted small">{fname}</span>}
      </div>
      {msg.text && <p className={msg.type === 'ok' ? 'uji-ok' : 'ck-err'} role="status">{msg.text}</p>}
      {prog && <p className="muted small" role="status">{prog}</p>}

      {units.length > 0 && (
        <>
          <div className="filter-grid" style={{ marginTop: 10 }}>
            <label className="field"><span>Jenis</span>
              <select value={tipe} onChange={(e) => setTipe(e.target.value)}>{RECOM_TIPE.map((t) => <option key={t.key} value={t.key}>{t.name}</option>)}</select>
            </label>
            <label className="field"><span>Periode</span><input value={periode} onChange={(e) => setPeriode(e.target.value)} placeholder="mis. Semester I 2027" maxLength={40} /></label>
            <label className="field"><span>Masa berlaku (bulan)</span><input type="number" min={1} max={120} value={bulan} onChange={(e) => setBulan(Math.max(1, Math.min(120, +e.target.value || MASA_DEFAULT)))} /></label>
          </div>
          <p className="muted small">Berlaku sampai = tanggal lulus (bila kosong, tanggal recom) + masa berlaku, hanya untuk unit berstatus Sudah Recom. Periode yang sama ditimpa; periode berbeda disimpan sebagai riwayat baru.</p>

          <div className="uji-sum">
            <b>{units.length} unit · {devs} temuan</b>
            <span className="pill st-ok">Berlaku {count('ok')}</span>
            <span className="pill st-soon">Segera habis {count('soon')}</span>
            <span className="pill st-exp">Expired {count('exp')}</span>
            <span className="pill st-exp">Belum recom {count('belum')}</span>
            <span className="pill">Scrap {count('scrap')}</span>
          </div>
          <div className="tscroll">
            <table className="gt-fit">
              <thead><tr><th className="l">Area (sheet)</th><th>Unit</th><th>Sudah recom</th><th>Belum recom</th><th>Scrap / mutasi / lain</th><th>Temuan</th></tr></thead>
              <tbody>
                {info.filter((x) => !x.skipped).map((x) => {
                  const us = withSt.filter((u) => u.area === x.area);
                  return (
                    <tr key={x.area}>
                      <td className="l">{x.area}</td><td>{us.length}</td>
                      <td>{us.filter((u) => u.status === 'Sudah Recom').length}</td><td>{us.filter((u) => u.status === 'Belum Recom').length}</td>
                      <td>{us.filter((u) => !['Sudah Recom', 'Belum Recom'].includes(u.status)).length}</td>
                      <td>{us.reduce((a, u) => a + u.devs.length, 0)}</td>
                    </tr>
                  );
                })}
                {info.filter((x) => x.skipped).map((x) => <tr key={x.area} className="muted"><td className="l">{x.area}</td><td colSpan={5}>Dilewati (bukan sheet data unit)</td></tr>)}
              </tbody>
            </table>
          </div>

          <h3 className="sec">Contoh 15 unit pertama</h3>
          <div className="tscroll">
            <table className="gt-fit">
              <thead><tr><th className="l">Kode</th><th className="l">Merk / model</th><th className="l">Area</th><th>Status</th><th>Tgl recom</th><th>Tgl lulus</th><th>Berlaku sampai</th><th>Temuan</th></tr></thead>
              <tbody>
                {withSt.slice(0, 15).map((u) => (
                  <tr key={u.kode}><td className="l"><b>{u.kode}</b></td><td className="l">{u.merk || '–'}</td><td className="l">{u.area}</td><td>{u.status}</td><td>{fd(u.tgl_recom)}</td><td>{fd(u.tgl_lulus)}</td><td>{fd(u.berlaku)}</td><td>{u.devs.length}</td></tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="row" style={{ marginTop: 12 }}>
            {ask && (
              <>
                <label className="field"><span>Kata sandi</span><input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus /></label>
                <button type="button" className="btn" disabled={busy || !pw} onClick={() => save(true)}>Buka kunci dan simpan</button>
              </>
            )}
            <button type="button" className="btn primary" disabled={busy || ask} onClick={() => save(false)}>{busy ? 'Menyimpan…' : `Simpan ${units.length} unit`}</button>
            <button type="button" className="btn" onClick={() => { setUnits([]); setInfo([]); setMsg({ type: '', text: '' }); }}>Batal</button>
          </div>
        </>
      )}
    </div>
  );
}
