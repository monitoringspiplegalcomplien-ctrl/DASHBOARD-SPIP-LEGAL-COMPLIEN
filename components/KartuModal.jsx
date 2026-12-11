'use client';

import { useEffect, useRef, useState } from 'react';

// Cetak kartu SIO di dalam halaman yang sama (jendela pratinjau), tanpa pindah halaman atau tab baru.
export default function KartuModal({ id = '', label = 'Cetak kartu', cls = 'btn sm' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open]);
  const print = () => { const w = ref.current && ref.current.contentWindow; if (w) { w.focus(); w.print(); } };
  return (
    <>
      <button type="button" className={cls} onClick={() => setOpen(true)}>{label}</button>
      {open && (
        <div className="pv-back" role="dialog" aria-modal="true" aria-label="Cetak kartu SIO" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="pv-modal">
            <div className="pv-head">
              <b>Cetak kartu SIO</b>
              <span className="row">
                <button type="button" className="btn sm" onClick={print}>Cetak / simpan PDF</button>
                <button type="button" className="btn sm" onClick={() => setOpen(false)}>Tutup</button>
              </span>
            </div>
            <div style={{ position: 'relative', flex: 1, minHeight: 0, background: '#fff' }}>
              <div className="muted" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>Memuat…</div>
              <iframe ref={ref} title="Kartu SIO" src={`/admin/sertifikat/kartu?embed=1${id ? `&id=${id}` : ''}`} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0, background: '#fff' }} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
