'use client';

import { useState } from 'react';
import { fetchPdfUrl } from '@/lib/pdfClient';

// Tombol buka PDF sertifikat (halaman tertentu). File diambil per potongan lalu dibuka di tab baru.
export default function PdfLink({ id, page = 1 }) {
  const [busy, setBusy] = useState(false);
  async function open() {
    const w = window.open('', '_blank');
    setBusy(true);
    try {
      const url = await fetchPdfUrl(id);
      if (w) w.location.href = `${url}#page=${page}`; else window.location.href = `${url}#page=${page}`;
    } catch (e) {
      if (w) w.close();
      alert(e.message);
    }
    setBusy(false);
  }
  return <button type="button" className="btn sm" disabled={busy} onClick={open}>{busy ? '…' : 'PDF'}</button>;
}
