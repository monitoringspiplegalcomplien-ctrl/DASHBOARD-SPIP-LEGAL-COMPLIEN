'use client';

import { useEffect, useState } from 'react';

// Lihat file sertifikat langsung di dalam aplikasi (jendela pratinjau), tanpa mengunduh dulu lewat JavaScript.
export default function SertFileLink({ id, page = 1, label = 'Lihat' }) {
  const [open, setOpen] = useState(false);
  const url = `/api/admin/sertifikat/file?id=${id}&view=1`;
  useEffect(() => {
    if (!open) return undefined;
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open]);
  return (
    <>
      <button type="button" className="btn sm" onClick={() => setOpen(true)}>{label}</button>
      {open && (
        <div className="pv-back" role="dialog" aria-modal="true" aria-label="File sertifikat" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="pv-modal">
            <div className="pv-head">
              <b>File sertifikat</b>
              <span className="row">
                <a className="btn sm" href={url} target="_blank" rel="noreferrer">Buka di tab baru</a>
                <button type="button" className="btn sm" onClick={() => setOpen(false)}>Tutup</button>
              </span>
            </div>
            <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
              <div className="muted" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>Memuat…</div>
              <iframe title="File sertifikat" src={`${url}#page=${page}&zoom=page-width`} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
