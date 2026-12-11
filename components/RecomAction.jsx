'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { MASA_DEFAULT, RECOM_STATUS, RECOM_TIPE, hitungBerlaku } from '@/lib/recomShared';

// Tambah unit atau catat Commissioning / Re-commissioning satu unit. Terkunci kata sandi.
export default function RecomAction({ unit = null, areas = [] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const isNew = !unit;
  const [u, setU] = useState({ kode: unit ? unit.kode : '', merk: unit ? unit.merk : '', perusahaan: unit ? unit.perusahaan : '', area: unit ? unit.area : '' });
  const [l, setL] = useState({
    tipe: unit && unit.tipe ? unit.tipe : 'recommissioning', periode: unit && unit.periode ? unit.periode : '', status_recom: unit && unit.log_id ? unit.status_recom : 'Sudah Recom',
    tgl_recom: unit && unit.tgl_recom ? unit.tgl_recom : '', tgl_lulus: unit && unit.tgl_lulus ? unit.tgl_lulus : '', berlaku_sampai: unit && unit.berlaku_sampai ? unit.berlaku_sampai : '',
    hm: unit && unit.hm != null ? String(unit.hm) : '', e_drive: unit && unit.e_drive ? unit.e_drive : '', keterangan: unit && unit.keterangan ? unit.keterangan : '',
  });
  const [auto, setAuto] = useState(!(unit && unit.berlaku_sampai));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [ask, setAsk] = useState(false);
  const [pw, setPw] = useState('');

  const setLf = (k) => (e) => {
    const v = e.target.value;
    setL((x) => {
      const n = { ...x, [k]: v };
      if (auto && ['tgl_recom', 'tgl_lulus', 'status_recom'].includes(k)) n.berlaku_sampai = hitungBerlaku(n.status_recom, n.tgl_recom, n.tgl_lulus, MASA_DEFAULT);
      return n;
    });
  };

  async function post(body) {
    const res = await fetch('/api/admin/recom', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const d = await res.json().catch(() => ({}));
    return { res, d };
  }

  async function save(e) {
    if (e && e.preventDefault) e.preventDefault();
    setBusy(true); setErr('');
    try {
      let unitId = unit ? unit.id : 0;
      let r = await post({ act: 'unit', id: unitId, ...u });
      if (r.res.status === 423) { setAsk(true); setBusy(false); return; }
      if (!r.res.ok) { setErr(r.d.error || 'Gagal menyimpan unit.'); setBusy(false); return; }
      unitId = r.d.id;
      r = await post({ act: 'log', unit_id: unitId, ...l });
      if (!r.res.ok) { setErr(r.d.error || 'Gagal menyimpan.'); setBusy(false); return; }
      setOpen(false);
      router.refresh();
    } catch {
      setErr('Tidak bisa terhubung. Coba lagi.');
    }
    setBusy(false);
  }

  async function unlock() {
    setBusy(true);
    const res = await fetch('/api/admin/unlock', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: pw }) });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setErr(d.error || 'Kata sandi salah.');
    setAsk(false); setPw(''); setErr('');
    await save();
  }

  return (
    <>
      <button type="button" className={`btn sm${isNew ? ' primary' : ''}`} onClick={() => setOpen(true)}>{isNew ? '+ Tambah unit / catat recom' : 'Catat / ubah'}</button>
      {open && (
        <div className="pv-back noprint" role="dialog" aria-modal="true" aria-label="Commissioning dan Re-commissioning" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="pv-modal pv-sm fa-modal">
            <div className="pv-head"><b>{isNew ? 'Tambah unit / catat recom' : `${unit.kode} · catat / ubah`}</b><button type="button" className="btn sm" onClick={() => setOpen(false)}>Tutup</button></div>
            <form className="fa-body fa-form" onSubmit={save}>
              <div className="fa-two">
                <label className="field"><span>Kode unit</span><input value={u.kode} onChange={(e) => setU({ ...u, kode: e.target.value })} maxLength={40} placeholder="mis. LD 0193" /></label>
                <label className="field"><span>Merk / model</span><input value={u.merk} onChange={(e) => setU({ ...u, merk: e.target.value })} maxLength={80} /></label>
                <label className="field"><span>Perusahaan</span><input value={u.perusahaan} onChange={(e) => setU({ ...u, perusahaan: e.target.value })} maxLength={60} /></label>
                <label className="field"><span>Area</span><input list="recom-areas" value={u.area} onChange={(e) => setU({ ...u, area: e.target.value })} maxLength={80} /></label>
                <datalist id="recom-areas">{areas.map((a) => <option key={a} value={a} />)}</datalist>
              </div>
              <div className="fa-two">
                <label className="field"><span>Jenis</span><select value={l.tipe} onChange={setLf('tipe')}>{RECOM_TIPE.map((t) => <option key={t.key} value={t.key}>{t.name}</option>)}</select></label>
                <label className="field"><span>Periode</span><input value={l.periode} onChange={setLf('periode')} maxLength={40} placeholder="mis. Semester I 2027" /></label>
                <label className="field"><span>Status recom</span><select value={l.status_recom} onChange={setLf('status_recom')}>{RECOM_STATUS.map((s) => <option key={s}>{s}</option>)}</select></label>
                <label className="field"><span>KM / HM unit</span><input inputMode="decimal" value={l.hm} onChange={setLf('hm')} /></label>
                <label className="field"><span>Tanggal recom</span><input type="date" value={l.tgl_recom} onChange={setLf('tgl_recom')} /></label>
                <label className="field"><span>Tanggal lulus</span><input type="date" value={l.tgl_lulus} onChange={setLf('tgl_lulus')} /></label>
                <label className="field"><span>Berlaku sampai</span><input type="date" value={l.berlaku_sampai} onChange={(e) => { setAuto(false); setL({ ...l, berlaku_sampai: e.target.value }); }} /></label>
                <label className="field"><span>Tanggal upload E-DRIVE</span><input type="date" value={l.e_drive} onChange={setLf('e_drive')} /></label>
              </div>
              <p className="muted small">Berlaku sampai otomatis {MASA_DEFAULT} bulan dari tanggal lulus (atau tanggal recom), hanya untuk status Sudah Recom. Bisa diubah.</p>
              <label className="field"><span>Keterangan</span><input value={l.keterangan} onChange={setLf('keterangan')} maxLength={300} /></label>
              {ask && (
                <div className="fa-ask">
                  <label className="field"><span>Kata sandi</span><input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus /></label>
                  <button type="button" className="btn" disabled={busy || !pw} onClick={unlock}>Buka kunci dan simpan</button>
                </div>
              )}
              {err && <p className="ck-err" role="alert">{err}</p>}
              <button className="btn primary" disabled={busy || ask}>{busy ? 'Menyimpan…' : 'Simpan'}</button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
