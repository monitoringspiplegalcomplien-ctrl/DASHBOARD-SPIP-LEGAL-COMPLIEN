'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function UjiDelete({ id }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  async function del() {
    if (!window.confirm('Hapus sertifikat ini dari riwayat?')) return;
    setBusy(true);
    setErr('');
    const res = await fetch('/api/admin/uji-riksa', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.status === 423) return setErr('Terkunci. Buka dulu lewat menu Tambah / impor.');
    if (!res.ok) return setErr(data.error || 'Gagal menghapus.');
    router.refresh();
  }
  return (
    <>
      <button type="button" className="btn sm" disabled={busy} onClick={del}>Hapus</button>
      {err && <small className="ck-err">{err}</small>}
    </>
  );
}
