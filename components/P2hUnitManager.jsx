'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

// Daftar unit P2H: tambah satu unit atau banyak sekaligus, ubah, dan nonaktifkan. Terkunci kata sandi.
export default function P2hUnitManager({ templates, units }) {
  const router = useRouter();
  const [mode, setMode] = useState('one');
  const [f, setF] = useState({ kode: '', tpl: templates[0]?.key || '', lokasi: '', keterangan: '' });
  const [bulk, setBulk] = useState('');
  const [edit, setEdit] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [ask, setAsk] = useState(false);
  const [pw, setPw] = useState('');
  const [pending, setPending] = useState(null);

  async function call(method, body) {
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      const res = await fetch('/api/admin/p2h-unit', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const d = await res.json().catch(() => ({}));
      if (res.status === 423) { setPending({ method, body }); setAsk(true); setBusy(false); return false; }
      if (!res.ok) { setErr(d.error || 'Gagal menyimpan.'); setBusy(false); return false; }
      setMsg(method === 'POST' ? `${d.added} unit ditambahkan${d.skipped && d.skipped.length ? `, ${d.skipped.length} dilewati karena kodenya sudah ada` : ''}.` : 'Tersimpan.');
      setBusy(false);
      router.refresh();
      return true;
    } catch {
      setErr('Tidak bisa terhubung. Coba lagi.');
      setBusy(false);
      return false;
    }
  }

  async function unlock() {
    setBusy(true);
    const res = await fetch('/api/admin/unlock', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: pw }) });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setErr(d.error || 'Kata sandi salah.');
    setAsk(false);
    setPw('');
    if (pending) await call(pending.method, pending.body);
    setPending(null);
  }

  async function add(e) {
    e.preventDefault();
    const ok = await call('POST', mode === 'one' ? f : { bulk });
    if (ok) { setF({ ...f, kode: '', lokasi: '', keterangan: '' }); setBulk(''); }
  }

  async function saveEdit() {
    const ok = await call('PUT', { id: edit.id, kode: edit.kode, tpl: edit.tpl, lokasi: edit.lokasi, keterangan: edit.keterangan });
    if (ok) setEdit(null);
  }

  return (
    <div className="card">
      <div className="row spread">
        <h2 style={{ margin: 0 }}>Tambah unit P2H</h2>
        <div className="row">
          <button type="button" className={`btn sm${mode === 'one' ? ' primary' : ''}`} onClick={() => setMode('one')}>Satu unit</button>
          <button type="button" className={`btn sm${mode === 'bulk' ? ' primary' : ''}`} onClick={() => setMode('bulk')}>Banyak sekaligus</button>
        </div>
      </div>
      <form onSubmit={add} className="p2h-addform">
        {mode === 'one' ? (
          <div className="filter-grid">
            <label className="field"><span>Kode unit</span><input value={f.kode} onChange={(e) => setF({ ...f, kode: e.target.value })} placeholder="mis. FL-01" maxLength={40} /></label>
            <label className="field"><span>Jenis alat</span>
              <select value={f.tpl} onChange={(e) => setF({ ...f, tpl: e.target.value })}>
                {templates.map((t) => <option key={t.key} value={t.key}>{t.name}</option>)}
              </select>
            </label>
            <label className="field"><span>Lokasi</span><input value={f.lokasi} onChange={(e) => setF({ ...f, lokasi: e.target.value })} placeholder="mis. Workshop Hauling" maxLength={80} /></label>
            <label className="field"><span>Keterangan (opsional)</span><input value={f.keterangan} onChange={(e) => setF({ ...f, keterangan: e.target.value })} placeholder="merk / tipe / nomor seri" maxLength={120} /></label>
          </div>
        ) : (
          <label className="field">
            <span>Satu baris per unit: KODE; jenis alat; lokasi; keterangan (jenis boleh ditulis: forklift, merlo, crane truck, overhead crane, compressor, welding, gas las, travo las, grinda, cutting wheel, hydraulic press)</span>
            <textarea rows={6} value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder={'FL-01; forklift; Workshop Hauling\nGR-03; grinda; Workshop Fabrikasi'} />
          </label>
        )}
        {ask && (
          <div className="fa-ask">
            <label className="field"><span>Kata sandi (untuk membuka kunci)</span><input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus /></label>
            <button type="button" className="btn" disabled={busy || !pw} onClick={unlock}>Buka kunci dan simpan</button>
          </div>
        )}
        {err && <p className="ck-err" role="alert">{err}</p>}
        {msg && <p className="muted small" role="status">{msg}</p>}
        <button className="btn primary" disabled={busy || ask}>{busy ? 'Menyimpan…' : 'Tambah unit'}</button>
      </form>

      <h2 className="sec">Daftar unit ({units.length})</h2>
      <div className="tscroll">
        <table className="gt-fit">
          <thead><tr><th className="l">Kode unit</th><th className="l">Jenis alat</th><th className="l">Lokasi</th><th className="l">Keterangan</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody>
            {units.map((u) => (edit && edit.id === u.id ? (
              <tr key={u.id}>
                <td className="l"><input value={edit.kode} onChange={(e) => setEdit({ ...edit, kode: e.target.value })} maxLength={40} /></td>
                <td className="l">
                  <select value={edit.tpl} onChange={(e) => setEdit({ ...edit, tpl: e.target.value })}>
                    {templates.map((t) => <option key={t.key} value={t.key}>{t.name}</option>)}
                  </select>
                </td>
                <td className="l"><input value={edit.lokasi} onChange={(e) => setEdit({ ...edit, lokasi: e.target.value })} maxLength={80} /></td>
                <td className="l"><input value={edit.keterangan} onChange={(e) => setEdit({ ...edit, keterangan: e.target.value })} maxLength={120} /></td>
                <td>{u.is_active ? 'Aktif' : 'Nonaktif'}</td>
                <td className="nowrap"><button type="button" className="btn sm primary" disabled={busy} onClick={saveEdit}>Simpan</button> <button type="button" className="btn sm" onClick={() => setEdit(null)}>Batal</button></td>
              </tr>
            ) : (
              <tr key={u.id} className={u.is_active ? '' : 'muted'}>
                <td className="l nowrap"><b>{u.kode}</b></td>
                <td className="l">{u.nama}</td>
                <td className="l">{u.lokasi || '–'}</td>
                <td className="l">{u.keterangan || '–'}</td>
                <td><span className={`pill ${u.is_active ? 'ok' : ''}`}>{u.is_active ? 'Aktif' : 'Nonaktif'}</span></td>
                <td className="nowrap">
                  <button type="button" className="btn sm" onClick={() => setEdit({ id: u.id, kode: u.kode, tpl: u.tpl_key, lokasi: u.lokasi, keterangan: u.keterangan })}>Edit</button>{' '}
                  <button type="button" className="btn sm" disabled={busy} onClick={() => call('PUT', { id: u.id, is_active: !u.is_active })}>{u.is_active ? 'Nonaktifkan' : 'Aktifkan'}</button>
                </td>
              </tr>
            )))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
