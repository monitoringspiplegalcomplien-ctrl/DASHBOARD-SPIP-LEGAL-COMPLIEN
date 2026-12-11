'use client';

import { useEffect, useRef } from 'react';

// Filter langsung menyesuaikan: pilihan dropdown dan tanggal terkirim otomatis, kolom cari menunggu jeda mengetik.
// Diletakkan di dalam <form>. Tombol Terapkan tetap ada sebagai cadangan.
export default function AutoFilter({ delay = 600 }) {
  const ref = useRef(null);
  useEffect(() => {
    const form = ref.current && ref.current.closest('form');
    if (!form) return undefined;
    let t = null;
    // Setelah halaman dimuat ulang oleh filter cari, kembalikan kursor ke kolom yang sedang diketik.
    try {
      const nm = sessionStorage.getItem('af_focus');
      if (nm) {
        sessionStorage.removeItem('af_focus');
        const el = form.querySelector(`input[name="${CSS.escape(nm)}"]`);
        if (el) { el.focus(); const n = el.value.length; try { el.setSelectionRange(n, n); } catch {} }
      }
    } catch {}
    const go = () => {
      clearTimeout(t);
      try {
        const a = document.activeElement;
        if (a && form.contains(a) && a.name && a.matches('input[type="search"], input[type="text"]')) sessionStorage.setItem('af_focus', a.name);
      } catch {}
      if (typeof form.requestSubmit === 'function') form.requestSubmit();
      else form.submit();
    };
    const onChange = (e) => {
      const el = e.target;
      if (el.matches('select, input[type="date"]')) go();
    };
    const onInput = (e) => {
      const el = e.target;
      if (el.matches('input[type="search"], input[type="text"]')) {
        clearTimeout(t);
        t = setTimeout(go, delay);
      }
    };
    form.addEventListener('change', onChange);
    form.addEventListener('input', onInput);
    return () => {
      clearTimeout(t);
      form.removeEventListener('change', onChange);
      form.removeEventListener('input', onInput);
    };
  }, [delay]);
  return <span ref={ref} hidden aria-hidden="true" />;
}
