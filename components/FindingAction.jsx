'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

const LABEL = { progres: 'Progres perbaikan', closing: 'Closing' };
const fd = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '–');

// Tombol "Update" per temuan: catat progres / closing, dan lihat riwayat perbaikan. Terkunci kata sandi.
export default function FindingAction({ f, endpoint = '/api/admin/temuan-log' }) {
  const router = useRouter();
  const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState('progres');
  const [date, setDate] = useState(today);
  const [name, setName] = useState('');
  const [nrp, setNrp] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [ask, setAsk] = useState(false); // butuh kata sandi
  const [pw, setPw] = useState('');

  function show() {
    try {
      setName(localStorage.getItem('spip_fu_name') || '');
      setNrp(localStorage.getItem('spip_fu_nrp') || '');
    } catch {}
    setErr('');
    setOpen(true);
  }

  async function unlock() {
    setBusy(true);
    const res = await fetch('/api/admin/unlock', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: pw }) });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setErr(d.error || 'Kata sandi salah.');
    setAsk(false);
    setPw('');
    setErr('');
    await save();
  }

  async function save(e) {
    if (e && e.preventDefault) e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fid: f.fid, status, date, name, nrp, note }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.status === 423) { setAsk(true); setBusy(false); return; }
      if (!res.ok) setErr(d.error || 'Gagal menyimpan.');
      else {
        try { localStorage.setItem('spip_fu_name', name); localStorage.setItem('spip_fu_nrp', nrp); } catch {}
        setOpen(false);
        setNote('');
        router.refresh();
      }
    } catch {
      setErr('Tidak bisa terhubung. Coba lagi.');
    }
    setBusy(false);
  }

  const closed = f.status === 'closing';
  return (
    <>
      <button type="button" className="btn sm" onClick={show}>{closed ? 'Riwayat' : 'Update'}</button>
      {open && (
        <div className="pv-back noprint" role="dialog" aria-modal="true" aria-label="Perbaikan temuan" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="pv-modal pv-sm fa-modal">
            <div className="pv-head">
              <b>{f.kode ? `${f.kode} · ` : ''}{f.item}</b>
              <button type="button" className="btn sm" onClick={() => setOpen(false)}>Tutup</button>
            </div>
            <div className="fa-body">
              <p className="fa-poin"><b>Temuan ({fd(f.tgl)}):</b> {f.poin}{f.ket ? ` — ${f.ket}` : ''}</p>
              <div className="fa-lt">
                <span>Temuan → Progres <b>{f.lt_progres == null ? '–' : `${f.lt_progres} hari`}</b></span>
                <span>Progres → Closing <b>{f.lt_closing == null ? '–' : `${f.lt_closing} hari`}</b></span>
                <span>{closed ? 'Total' : 'Berjalan'} <b>{closed ? (f.lt_total == null ? '–' : `${f.lt_total} hari`) : `${f.umur ?? 0} hari`}</b></span>
              </div>

              <h4>Riwayat perbaikan</h4>
              {f.logs.length ? (
                <ol className="fa-log">
                  {f.logs.map((l) => (
                    <li key={l.id}>
                      <span className={`pill ${l.status === 'closing' ? 'ok' : 'warn'}`}>{l.status === 'closing' ? 'Closing' : 'Progres'}</span>{' '}
                      <b>{fd(l.tgl)}</b> · {l.name} ({l.nrp})<br /><span className="muted">{l.note}</span>
                    </li>
                  ))}
                </ol>
              ) : <p className="muted small">Belum ada progres. Temuan tercatat {fd(f.tgl)}.</p>}
              {closed && !f.logs.length && <p className="muted small">Closing tercatat lewat tindak lanjut di halaman checklist{f.tgl_closing ? ` pada ${fd(f.tgl_closing)}` : ''}.</p>}

              {!closed && (
                <form onSubmit={save} className="fa-form">
                  <h4>Catat perbaikan</h4>
                  <div className="row">
                    <label className="chip-radio"><input type="radio" name="st" checked={status === 'progres'} onChange={() => setStatus('progres')} /> {LABEL.progres}</label>
                    <label className="chip-radio"><input type="radio" name="st" checked={status === 'closing'} onChange={() => setStatus('closing')} /> {LABEL.closing}</label>
                  </div>
                  <label className="field"><span>Tanggal</span><input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} /></label>
                  <div className="fa-two">
                    <label className="field"><span>Nama</span><input type="text" value={name} onChange={(e) => setName(e.target.value)} /></label>
                    <label className="field"><span>NRP</span><input type="text" value={nrp} onChange={(e) => setNrp(e.target.value.toUpperCase())} /></label>
                  </div>
                  <label className="field"><span>{status === 'closing' ? 'Perbaikan yang dilakukan' : 'Progres perbaikan'}</span>
                    <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder={status === 'closing' ? 'mis. kepala kunci diganti baru, diverifikasi laik operasi' : 'mis. menunggu suku cadang, PO terbit'} /></label>
                  {ask && (
                    <div className="fa-ask">
                      <label className="field"><span>Kata sandi</span><input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus /></label>
                      <button type="button" className="btn" disabled={busy || !pw} onClick={unlock}>Buka kunci & simpan</button>
                    </div>
                  )}
                  {err && <p className="ckx-msg err" role="alert">{err}</p>}
                  <button className="btn primary" disabled={busy || ask}>{busy ? 'Menyimpan…' : status === 'closing' ? 'Simpan closing' : 'Simpan progres'}</button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
