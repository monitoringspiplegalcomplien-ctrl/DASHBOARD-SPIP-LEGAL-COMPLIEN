'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

const F = [
  ['kode_unit', 'Kode unit'], ['jenis_alat', 'Jenis alat *'], ['merk_type', 'Merk / type'], ['no_seri', 'No. seri'],
  ['kapasitas', 'Kapasitas'], ['lokasi', 'Lokasi'], ['no_surat', 'No. surat'], ['jenis_pemeriksaan', 'Jenis pemeriksaan (Pertama / Re-sertifikasi / Berkala)'],
];

// Form edit satu sertifikat uji riksa.
export default function UjiEditForm({ id, initial, backHref }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const set = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value }));

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/admin/uji-riksa', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, row: v }) });
      const d = await res.json().catch(() => ({}));
      if (res.status === 423) { router.refresh(); return; }
      if (!res.ok) setMsg({ t: 'err', m: d.error || 'Gagal menyimpan.' });
      else { setMsg({ t: 'ok', m: 'Tersimpan.' }); router.refresh(); setTimeout(() => router.push(backHref), 600); }
    } catch {
      setMsg({ t: 'err', m: 'Tidak bisa terhubung. Coba lagi.' });
    }
    setBusy(false);
  }

  async function del() {
    if (!window.confirm('Hapus sertifikat ini?')) return;
    setBusy(true);
    const res = await fetch('/api/admin/uji-riksa', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
    setBusy(false);
    if (res.ok) router.push('/admin/uji-riksa');
    else setMsg({ t: 'err', m: 'Gagal menghapus.' });
  }

  return (
    <form className="card" onSubmit={save}>
      <div className="uji-form">
        {F.map(([k, l]) => (
          <label className="field" key={k}><span>{l}</span><input type="text" value={v[k] || ''} onChange={set(k)} /></label>
        ))}
        <label className="field"><span>Tanggal uji</span><input type="date" value={v.tanggal_uji || ''} onChange={set('tanggal_uji')} /></label>
        <label className="field"><span>Berlaku sampai *</span><input type="date" value={v.berlaku_sampai || ''} onChange={set('berlaku_sampai')} /></label>
        <label className="field wide"><span>Penerbit / PJK3</span><input type="text" value={v.penerbit || ''} onChange={set('penerbit')} /></label>
        <label className="field wide"><span>Catatan</span><input type="text" value={v.catatan || ''} onChange={set('catatan')} /></label>
      </div>
      {msg && <p className={`ckx-msg ${msg.t}`} role="status">{msg.m}</p>}
      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn primary" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan perubahan'}</button>
        <a className="btn" href={backHref}>Batal</a>
        <button type="button" className="btn danger" disabled={busy} onClick={del}>Hapus</button>
      </div>
      <p className="muted small">File PDF yang sudah terhubung tetap dipertahankan. Status dihitung ulang otomatis dari tanggal berlaku.</p>
    </form>
  );
}
