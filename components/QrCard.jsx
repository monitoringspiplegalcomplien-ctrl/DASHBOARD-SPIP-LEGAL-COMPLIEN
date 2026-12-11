'use client';

import { useState } from 'react';
import KatBadge from '@/components/KatBadge';
import QrDownload from '@/components/QrDownload';
import PptExport from '@/components/PptExport';

// Kartu QR yang bisa ditekan: langsung muncul pilihan unduh (PNG dengan label, PPT riwayat) dan buka checklist.
export default function QrCard({ r, url, shortUrl }) {
  const [open, setOpen] = useState(false);
  const onKey = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setOpen(true);
    }
  };
  return (
    <>
      <figure className="qr-card qr-click" role="button" tabIndex={0} onClick={() => setOpen(true)} onKeyDown={onKey} aria-label={`Pilihan unduh ${r.kode_aset || r.detail_jenis || r.jenis}`}>
        <span className="qr-hint noprint">Tekan untuk unduh</span>
        <div className="qr-img" dangerouslySetInnerHTML={{ __html: r.svg }} />
        <figcaption>
          {r.badge ? <span className="kat kat-none">{r.badge}</span> : <KatBadge kategori={r.kategori} />}
          {r.kode_aset ? <b className="qr-kode">{r.kode_aset}</b> : null}
          <strong>{r.detail_jenis || r.jenis}</strong>
          <span>{r.lokasi}</span>
          <small>{shortUrl}</small>
        </figcaption>
      </figure>
      {open && (
        <div className="pv-back noprint" role="dialog" aria-modal="true" aria-label="Pilihan unduh QR" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="pv-modal pv-sm">
            <div className="pv-head">
              <b>{r.kode_aset ? `${r.kode_aset} · ` : ''}{r.detail_jenis || r.jenis}</b>
              <button type="button" className="btn sm" onClick={() => setOpen(false)}>Tutup</button>
            </div>
            <div className="qr-pick">
              <div className="muted small">{r.kategori ? `${r.kategori} · ` : ''}{r.lokasi}</div>
              <div className="row">
                <QrDownload url={url} slug={r.slug} kode={r.kode_aset || ''} title={r.detail_jenis || r.jenis || ''} lokasi={r.lokasi || ''} kategori={r.kategori || ''} foot={r.foot || undefined} />
                {!r.noPpt && <PptExport query={`?type=unit&slug=${r.slug}`} label="PPT riwayat" />}
                <a className="btn sm" href={url} target="_blank" rel="noreferrer">{r.openLabel || 'Buka checklist'}</a>
              </div>
              <p className="muted small">Unduh PNG membuka pratinjau yang teks labelnya bisa diedit lebih dulu.</p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
