'use client';

import { Suspense, useEffect, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

// Garis progres di atas layar begitu tombol atau link ditekan, supaya terasa responsif selagi halaman memuat data.
function Inner() {
  const path = usePathname();
  const sp = useSearchParams();
  const [on, setOn] = useState(false);

  useEffect(() => { setOn(false); }, [path, sp]);

  useEffect(() => {
    let timer;
    const start = () => { setOn(true); clearTimeout(timer); timer = setTimeout(() => setOn(false), 20000); };
    const click = (e) => {
      const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (!a || a.target === '_blank' || a.hasAttribute('download') || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      let u;
      try { u = new URL(a.href, window.location.href); } catch { return; }
      if (u.origin !== window.location.origin || u.pathname.startsWith('/api/')) return;
      if (u.pathname === window.location.pathname && u.search === window.location.search) return;
      start();
    };
    const submit = (e) => { if (e.target && String(e.target.method).toLowerCase() === 'get') start(); };
    document.addEventListener('click', click, true);
    document.addEventListener('submit', submit, true);
    return () => { clearTimeout(timer); document.removeEventListener('click', click, true); document.removeEventListener('submit', submit, true); };
  }, []);

  return on ? <div className="navprog" role="progressbar" aria-label="Memuat halaman"><i /></div> : null;
}

export default function NavProgress() {
  return <Suspense fallback={null}><Inner /></Suspense>;
}
