'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { readKalFile } from '@/lib/kalClient';
import { addMonths, kalStatus, KAL_PILL, sisaText } from '@/lib/kalibrasiShared';

const fd = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '–');
const MAX = 4 * 1024 * 1024;

// Tombol "Kalibrasi" per alat: lihat riwayat dan catat kalibrasi baru beserta sertifikat. Terkunci kata sandi.
export default function KalibrasiAction({ a }) {
  const router = useRouter();
  const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const [open, setOpen] = useState(false);
  const [logs, setLogs] = useState(null);
  const [tgl, setTgl] = useState(today);
  const [berlaku, setBerlaku] = useState(a.bulan ? addMonths(today, a.bulan) : '');
  const [touched, setTouched] = useState(false);
  const [lembaga, setLembaga] = useState('');
  const [noSert, setNoSert] = useState('');
  const [catatan, setCatatan] = useState('');
  const [file, setFile] = useState(null);
  const fileId = useRef(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [ask, setAsk] = useState(false);
  const [pw, setPw] = useState('');
  const [reading, setReading] = useState('');

  async function show() {
    setOpen(true);
    setErr('');
    try {
      const res = await fetch(`/api/admin/kalibrasi/riwayat?id=${a.id}`);
      const d = await res.json();
      setLogs(d.logs || []);
    } catch {
      setLogs([]);
    }
  }

  function onTgl(v) {
    setTgl(v);
    if (!touched && a.bulan) setBerlaku(addMonths(v, a.bulan));
  }

  function onFile(e) {
    const f = e.target.files && e.target.files[0];
    fileId.current = null;
    if (!f) return setFile(null);
    if (f.size > MAX) { setErr('File terlalu besar. Maksimal 4 MB.'); e.target.value = ''; return setFile(null); }
    setErr('');
    setFile(f);
    baca(f);
  }

  // Baca tanggal kalibrasi, kadaluarsa, lembaga, dan nomor sertifikat dari file yang dipilih.
  async function baca(f) {
    setReading('Membaca sertifikat…');
    try {
      const { parsed: p } = await readKalFile(f, (t) => setReading(t));
      if (p.tgl) { setTgl(p.tgl); }
      if (p.berlaku) { setBerlaku(p.berlaku); setTouched(true); } else if (p.tgl && a.bulan) { setBerlaku(addMonths(p.tgl, a.bulan)); setTouched(false); }
      if (p.lembaga) setLembaga(p.lembaga);
      if (p.no_sertifikat) setNoSert(p.no_sertifikat);
      setReading(p.tgl || p.berlaku ? `Terbaca otomatis: kalibrasi ${p.tgl ? fd(p.tgl) : '–'}, berlaku sampai ${p.berlaku ? fd(p.berlaku) : `(dihitung ${a.bulan} bulan)`}. Periksa ulang sebelum menyimpan.` : 'Tanggal pada sertifikat tidak terbaca, isi manual.');
    } catch {
      setReading('Sertifikat tidak bisa dibaca otomatis, isi manual.');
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
    setErr('');
    await save();
  }

  async function save(e) {
    if (e && e.preventDefault) e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      if (file && !fileId.current) {
        const up = await fetch('/api/admin/kalibrasi/file', { method: 'POST', headers: { 'x-filename': encodeURIComponent(file.name) }, body: file });
        const ud = await up.json().catch(() => ({}));
        if (up.status === 423) { setAsk(true); setBusy(false); return; }
        if (!up.ok) { setErr(ud.error || 'Gagal mengunggah sertifikat.'); setBusy(false); return; }
        fileId.current = ud.id;
      }
      const res = await fetch('/api/admin/kalibrasi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ act: 'log', alat_id: a.id, tgl, berlaku, lembaga, no_sertifikat: noSert, catatan, file_id: fileId.current }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.status === 423) { setAsk(true); setBusy(false); return; }
      if (!res.ok) setErr(d.error || 'Gagal menyimpan.');
      else {
        setOpen(false);
        setLembaga(''); setNoSert(''); setCatatan(''); setFile(null); fileId.current = null; setLogs(null);
        router.refresh();
      }
    } catch {
      setErr('Tidak bisa terhubung. Coba lagi.');
    }
    setBusy(false);
  }

  async function hapus(id) {
    if (!window.confirm('Hapus catatan kalibrasi ini?')) return;
    setBusy(true);
    const res = await fetch('/api/admin/kalibrasi', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ act: 'hapus_log', id }) });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.status === 423) return setErr('Terkunci. Catat kalibrasi dulu untuk membuka kunci, atau buka halaman Mapping.');
    if (!res.ok) return setErr(d.error || 'Gagal menghapus.');
    setLogs((l) => (l || []).filter((x) => x.id !== id));
    router.refresh();
  }

  return (
    <>
      <button type="button" className="btn sm" onClick={show}>Kalibrasi</button>
      {open && (
        <div className="pv-back noprint" role="dialog" aria-modal="true" aria-label="Kalibrasi alat" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="pv-modal pv-sm fa-modal">
            <div className="pv-head">
              <b>{a.kode} · {a.jenis}</b>
              <button type="button" className="btn sm" onClick={() => setOpen(false)}>Tutup</button>
            </div>
            <div className="fa-body">
              <h4>Riwayat kalibrasi</h4>
              {logs === null ? <p className="muted small">Memuat…</p> : logs.length ? (
                <ol className="fa-log">
                  {logs.map((l, i) => {
                    const st = kalStatus(l.berlaku, today);
                    return (
                      <li key={l.id}>
                        <span className={`pill ${i === 0 ? KAL_PILL[st.key] : ''}`}>{i === 0 ? st.label : 'Sebelumnya'}</span>{' '}
                        <b>{fd(l.tgl)}</b> sampai <b>{fd(l.berlaku)}</b>{i === 0 ? ` (${sisaText(st.days)})` : ''}<br />
                        <span className="muted">{l.lembaga} · No. {l.no_sertifikat}{l.catatan ? ` · ${l.catatan}` : ''}</span><br />
                        {l.file_id ? <a href={`/api/admin/kalibrasi/file?id=${l.file_id}`} target="_blank" rel="noreferrer">Lihat sertifikat</a> : <span className="muted small">Sertifikat belum dilampirkan</span>}
                        {' '}<button type="button" className="ck-link" disabled={busy} onClick={() => hapus(l.id)}>Hapus</button>
                      </li>
                    );
                  })}
                </ol>
              ) : <p className="muted small">Belum pernah dikalibrasi.</p>}

              <form onSubmit={save} className="fa-form">
                <h4>Catat kalibrasi baru</h4>
                <div className="fa-two">
                  <label className="field"><span>Tanggal kalibrasi</span><input type="date" value={tgl} max={today} onChange={(e) => onTgl(e.target.value)} /></label>
                  <label className="field"><span>Berlaku sampai</span><input type="date" value={berlaku} onChange={(e) => { setBerlaku(e.target.value); setTouched(true); }} /></label>
                </div>
                <p className="muted small">Berlaku sampai mengikuti tanggal pada sertifikat; bila tidak tertulis, dihitung otomatis dari tanggal kalibrasi.</p>
                <label className="field"><span>Lembaga / laboratorium kalibrasi</span><input value={lembaga} onChange={(e) => setLembaga(e.target.value)} maxLength={120} placeholder="mis. nama laboratorium kalibrasi" /></label>
                <label className="field"><span>Nomor sertifikat</span><input value={noSert} onChange={(e) => setNoSert(e.target.value)} maxLength={80} /></label>
                <label className="field"><span>Sertifikat kalibrasi (PDF, JPG atau PNG, maks 4 MB): tanggal dan kadaluarsa dibaca otomatis</span><input type="file" accept="application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png" onChange={onFile} /></label>
                {reading && <p className="muted small">{reading}</p>}
                <label className="field"><span>Catatan (opsional)</span><input value={catatan} onChange={(e) => setCatatan(e.target.value)} maxLength={300} /></label>
                {ask && (
                  <div className="fa-ask">
                    <label className="field"><span>Kata sandi</span><input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus /></label>
                    <button type="button" className="btn" disabled={busy || !pw} onClick={unlock}>Buka kunci & simpan</button>
                  </div>
                )}
                {err && <p className="ckx-msg err" role="alert">{err}</p>}
                <button className="btn primary" disabled={busy || ask}>{busy ? 'Menyimpan…' : 'Simpan kalibrasi'}</button>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
