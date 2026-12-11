'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

async function call(body) {
  const res = await fetch('/api/admin/checklist', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const d = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, d };
}

const SRC = { bawaan: ['Bawaan', ''], diubah: ['Diubah', 'edit'], baru: ['Baru', 'new'] };

function Item({ t, isNew, onDone, onMsg }) {
  const [n, setN] = useState(t.n || '');
  const [ref, setRef] = useState(t.ref || '');
  const [kw, setKw] = useState(t.kw || '');
  const [q, setQ] = useState((t.q || []).join('\n'));
  const [busy, setBusy] = useState(false);
  const count = q.split('\n').filter((x) => x.trim()).length;

  async function run(body, ok) {
    setBusy(true);
    const r = await call(body);
    setBusy(false);
    if (r.status === 423) return onDone();
    if (!r.ok) return onMsg({ t: 'err', m: r.d.error || 'Gagal.' });
    onMsg({ t: 'ok', m: r.d.hidden ? 'Checklist sudah dipakai di inspeksi, jadi disembunyikan (riwayat tetap utuh).' : ok });
    onDone(true);
  }
  const save = () => run({ action: 'save', k: t.k || '', n, ref, kw, q: q.split('\n') }, isNew ? 'Checklist baru ditambahkan.' : 'Perubahan disimpan.');

  return (
    <div className="ckx-body">
      <label className="field"><span>Nama checklist</span><input type="text" value={n} onChange={(e) => setN(e.target.value)} /></label>
      <label className="field"><span>Dasar regulasi / acuan</span><input type="text" value={ref} onChange={(e) => setRef(e.target.value)} placeholder="mis. Permenaker 37/2016" /></label>
      <label className="field">
        <span>Kata kunci jenis aset (pisahkan koma){isNew ? ' *' : ''}</span>
        <input type="text" value={kw} onChange={(e) => setKw(e.target.value)} placeholder={t.src === 'bawaan' ? 'kosongkan untuk memakai pencocokan bawaan' : 'mis. toolbox, kotak perkakas'} />
        <small className="muted">Checklist dipilih otomatis bila Jenis / Detail jenis aset memuat salah satu kata ini. Saat inspeksi tetap bisa diganti manual.</small>
      </label>
      <label className="field"><span>Poin pemeriksaan, satu poin per baris ({count} poin)</span>
        <textarea value={q} onChange={(e) => setQ(e.target.value)} /></label>
      <div className="row">
        <button type="button" className="btn primary" disabled={busy} onClick={save}>{busy ? 'Menyimpan…' : isNew ? 'Tambah checklist' : 'Simpan'}</button>
        {!isNew && t.hidden && <button type="button" className="btn" disabled={busy} onClick={() => run({ action: 'show', k: t.k }, 'Checklist ditampilkan lagi.')}>Tampilkan lagi</button>}
        {!isNew && !t.hidden && t.src !== 'baru' && <button type="button" className="btn" disabled={busy} onClick={() => run({ action: 'hide', k: t.k }, 'Checklist disembunyikan.')}>Sembunyikan</button>}
        {!isNew && t.src === 'diubah' && <button type="button" className="btn" disabled={busy} onClick={() => window.confirm('Kembalikan ke isi bawaan?') && run({ action: 'reset', k: t.k }, 'Dikembalikan ke bawaan.')}>Kembalikan bawaan</button>}
        {!isNew && t.src === 'baru' && <button type="button" className="btn danger" disabled={busy} onClick={() => window.confirm('Hapus checklist ini?') && run({ action: 'delete', k: t.k }, 'Checklist dihapus.')}>Hapus</button>}
      </div>
    </div>
  );
}

export default function ChecklistEditor({ templates }) {
  const router = useRouter();
  const [msg, setMsg] = useState(null);
  const [addKey, setAddKey] = useState(0);
  const done = (changed) => {
    if (changed) setAddKey((k) => k + 1);
    router.refresh();
  };
  return (
    <>
      {msg && <p className={`ckx-msg ${msg.t}`} role="status">{msg.m}</p>}
      <details className="ckx-item" open>
        <summary><b>+ Tambah checklist baru</b></summary>
        <Item key={addKey} t={{ n: '', ref: '', kw: '', q: [], src: 'baru' }} isNew onDone={done} onMsg={setMsg} />
      </details>
      {templates.map((t) => {
        const [lab, cls] = t.hidden ? ['Disembunyikan', 'off'] : SRC[t.src];
        return (
          <details className="ckx-item" key={`${t.k}|${t.ver}|${t.hidden}`}>
            <summary>
              <span>{t.n} <span className={`ckx-badge ${cls}`}>{lab}</span></span>
              <span className="muted small">{t.q.length} poin</span>
            </summary>
            <Item t={t} onDone={done} onMsg={setMsg} />
          </details>
        );
      })}
    </>
  );
}
