'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { findFoto } from '@/lib/fotoDetect';
import { uploadSertFile } from '@/lib/sertClient';

// Ambil pas foto dari file sertifikat yang sudah tersimpan (data lama), lalu simpan sebagai foto pemegang.
// people: [{ nama, rowId, files: [fileId, ...] }]
export default function FotoAmbil({ people }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  if (!people.length && !msg) return null;

  async function run() {
    setBusy(true);
    let ok = 0; let none = 0;
    try {
      for (let i = 0; i < people.length; i += 1) {
        const p = people[i];
        setMsg(`Mencari foto ${i + 1} dari ${people.length}: ${p.nama}…`);
        let blob = null;
        for (const fid of p.files.slice(0, 3)) {
          try {
            const r = await fetch(`/api/admin/sertifikat/file?id=${fid}&view=1`, { cache: 'no-store' });
            if (r.status === 423) { router.refresh(); return; }
            if (!r.ok) continue;
            const b = await r.blob();
            const name = b.type === 'application/pdf' ? 'x.pdf' : 'x.jpg';
            blob = await findFoto(new File([b], name, { type: b.type }));
          } catch { blob = null; }
          if (blob) break;
        }
        if (!blob) { none += 1; continue; }
        try {
          const up = await uploadSertFile(new File([blob], 'foto.jpg', { type: 'image/jpeg' }));
          if (!up.id) continue;
          const res = await fetch('/api/admin/sertifikat', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: p.rowId, foto_id: up.id }) });
          if (res.ok) ok += 1;
        } catch { /* lanjut ke orang berikutnya */ }
      }
      setMsg(`Selesai: ${ok} foto tersimpan, ${none} tidak ditemukan foto pada filenya (isi manual atau tempel foto saat cetak).`);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card" style={{ margin: '10px 0' }}>
      <div className="row spread">
        <p className="muted" style={{ margin: 0 }}>{people.length ? `${people.length} orang belum punya pas foto. Foto bisa diambil otomatis dari file sertifikat/SIO yang sudah diunggah.` : 'Semua orang sudah dicek.'}</p>
        {people.length > 0 && <button type="button" className="btn primary" disabled={busy} onClick={run}>{busy ? 'Memproses…' : 'Ambil foto otomatis dari file'}</button>}
      </div>
      {msg && <p className="muted small" style={{ margin: '6px 0 0' }}>{msg}</p>}
    </div>
  );
}
