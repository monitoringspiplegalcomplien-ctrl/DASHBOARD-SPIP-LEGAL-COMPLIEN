'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

// Kelola daftar alat kalibrasi: tambah satu atau banyak sekaligus, ubah, nonaktifkan. Terkunci kata sandi.
export default function KalibrasiManager({ jenis, alat }) {
  const router = useRouter();
  const [mode, setMode] = useState('one');
  const [f, setF] = useState({ kode: '', jenis: jenis[0]?.key || '', merk: '', no_seri: '', lokasi: '' });
  const [bulk, setBulk] = useState('');
  const [edit, setEdit] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [ask, setAsk] = useState(false);
  const [pw, setPw] = useState('');
  const [pending, setPending] = useState(null);

  async function call(method, body) {
    setBusy(true); setErr(''); setMsg('');
    try {
      const res = await fetch('/api/admin/kalibrasi', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const d = await res.json().catch(() => ({}));
      if (res.status === 423) { setPending({ method, body }); setAsk(true); setBusy(false); return false; }
      if (!res.ok) { setErr(d.error || 'Gagal menyimpan.'); setBusy(false); return false; }
      setMsg(method === 'POST' ? `${d.added} alat ditambahkan${d.skipped && d.skipped.length ? `, ${d.skipped.length} dilewati karena kodenya sudah ada` : ''}.` : 'Tersimpan.');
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
    setAsk(false); setPw('');
    if (pending) await call(pending.method, pending.body);
    setPending(null);
  }

  async function add(e) {
    e.preventDefault();
    const ok = await call('POST', mode === 'one' ? { act: 'alat', ...f } : { act: 'alat', bulk });
    if (ok) { setF({ ...f, kode: '', merk: '', no_seri: '' }); setBulk(''); }
  }

  async function saveEdit() {
    const ok = await call('PUT', { id: edit.id, kode: edit.kode, jenis: edit.jenis, merk: edit.merk, no_seri: edit.no_seri, lokasi: edit.lokasi });
    if (ok) setEdit(null);
  }

  return (
    <div className="card">
      <div className="row spread">
        <h2 style={{ margin: 0 }}>Tambah alat kalibrasi</h2>
        <div className="row">
          <button type="button" className={`btn sm${mode === 'one' ? ' primary' : ''}`} onClick={() => setMode('one')}>Satu alat</button>
          <button type="button" className={`btn sm${mode === 'bulk' ? ' primary' : ''}`} onClick={() => setMode('bulk')}>Banyak sekaligus</button>
        </div>
      </div>
      <form onSubmit={add} className="p2h-addform">
        {mode === 'one' ? (
          <div className="filter-grid">
            <label className="field"><span>Kode alat</span><input value={f.kode} onChange={(e) => setF({ ...f, kode: e.target.value })} placeholder="mis. TW-001" maxLength={40} /></label>
            <label className="field"><span>Jenis alat</span>
              <select value={f.jenis} onChange={(e) => setF({ ...f, jenis: e.target.value })}>
                {jenis.map((j) => <option key={j.key} value={j.key}>{j.name} ({j.bulan} bln)</option>)}
              </select>
            </label>
            <label className="field"><span>Merk / tipe</span><input value={f.merk} onChange={(e) => setF({ ...f, merk: e.target.value })} maxLength={80} /></label>
            <label className="field"><span>No. seri</span><input value={f.no_seri} onChange={(e) => setF({ ...f, no_seri: e.target.value })} maxLength={60} /></label>
            <label className="field"><span>Lokasi</span><input value={f.lokasi} onChange={(e) => setF({ ...f, lokasi: e.target.value })} placeholder="mis. Workshop Hauling" maxLength={80} /></label>
          </div>
        ) : (
          <label className="field">
            <span>Satu baris per alat: KODE; jenis; merk; no seri; lokasi (jenis: tyre inflator gauge, torque kritis, torque rutin, torque normal, master kalibrasi)</span>
            <textarea rows={6} value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder={'TW-001; torque kritis; Tohnichi; 12345; Workshop Hauling\nTI-002; tyre inflator gauge; ; ; Pit Stop'} />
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
        <button className="btn primary" disabled={busy || ask}>{busy ? 'Menyimpan…' : 'Tambah alat'}</button>
      </form>

      <h2 className="sec">Daftar alat ({alat.length})</h2>
      <div className="tscroll">
        <table className="gt-fit">
          <thead><tr><th className="l">Kode</th><th className="l">Jenis alat</th><th className="l">Merk / tipe</th><th className="l">No. seri</th><th className="l">Lokasi</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody>
            {alat.map((u) => (edit && edit.id === u.id ? (
              <tr key={u.id}>
                <td className="l"><input value={edit.kode} onChange={(e) => setEdit({ ...edit, kode: e.target.value })} maxLength={40} /></td>
                <td className="l"><select value={edit.jenis} onChange={(e) => setEdit({ ...edit, jenis: e.target.value })}>{jenis.map((j) => <option key={j.key} value={j.key}>{j.name}</option>)}</select></td>
                <td className="l"><input value={edit.merk} onChange={(e) => setEdit({ ...edit, merk: e.target.value })} maxLength={80} /></td>
                <td className="l"><input value={edit.no_seri} onChange={(e) => setEdit({ ...edit, no_seri: e.target.value })} maxLength={60} /></td>
                <td className="l"><input value={edit.lokasi} onChange={(e) => setEdit({ ...edit, lokasi: e.target.value })} maxLength={80} /></td>
                <td>{u.is_active ? 'Aktif' : 'Nonaktif'}</td>
                <td className="nowrap"><button type="button" className="btn sm primary" disabled={busy} onClick={saveEdit}>Simpan</button> <button type="button" className="btn sm" onClick={() => setEdit(null)}>Batal</button></td>
              </tr>
            ) : (
              <tr key={u.id} className={u.is_active ? '' : 'muted'}>
                <td className="l nowrap"><b>{u.kode}</b></td>
                <td className="l">{u.nama}</td>
                <td className="l">{u.merk || '–'}</td>
                <td className="l">{u.no_seri || '–'}</td>
                <td className="l">{u.lokasi || '–'}</td>
                <td><span className={`pill ${u.is_active ? 'ok' : ''}`}>{u.is_active ? 'Aktif' : 'Nonaktif'}</span></td>
                <td className="nowrap">
                  <button type="button" className="btn sm" onClick={() => setEdit({ id: u.id, kode: u.kode, jenis: u.jenis_key, merk: u.merk, no_seri: u.no_seri, lokasi: u.lokasi })}>Edit</button>{' '}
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
