'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import Logos from '@/components/Logos';

const I = (d) => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);
const ICON = {
  dash: I(<><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></>),
  ach: I(<><path d="M3 17l6-6 4 4 8-8" /><path d="M15 7h6v6" /></>),
  his: I(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>),
  tem: I(<><path d="M12 3l10 18H2L12 3z" /><path d="M12 10v4M12 17.5v.01" /></>),
  uji: I(<><path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6l8-3z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></>),
  rec: I(<><path d="M4 13l2-5a2 2 0 0 1 2-1h8a2 2 0 0 1 2 1l2 5v4H4z" /><circle cx="8" cy="17" r="1.5" /><circle cx="16" cy="17" r="1.5" /><path d="M9 11l2 2 4-4" /></>),
  ser: I(<><rect x="4" y="3" width="16" height="13" rx="2" /><path d="M8 8h8M8 11h5M9 16l-1 5 4-2 4 2-1-5" /></>),
  kal: I(<><circle cx="12" cy="13" r="8" /><path d="M12 13l3.5-3.5M12 5V3M9 3h6" /></>),
  p2h: I(<><rect x="3" y="9" width="18" height="8" rx="2" /><circle cx="7.5" cy="17.5" r="1.5" /><circle cx="16.5" cy="17.5" r="1.5" /><path d="M7 9V5h6l2 4M11 5v4" /></>),
  xls: I(<><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-6-6z" /><path d="M14 3v6h6M9 14l4 4M13 14l-4 4" /></>),
};

const ITEMS = [
  ['/admin', 'Dashboard', 'Dashboard Summary SPIP', 'dash'],
  ['/admin/achievement', 'Achievement', 'Achievement SPIP', 'ach'],
  ['/admin/riwayat', 'Riwayat', 'Riwayat inspeksi', 'his'],
  ['/admin/temuan', 'Temuan', 'Temuan', 'tem'],
  ['/admin/uji-riksa', 'Uji Riksa', 'Uji riksa peralatan', 'uji'],
  ['/admin/p2h', 'P2H', 'P2H operator (pemeriksaan harian)', 'p2h'],
  ['/admin/kalibrasi', 'Kalibrasi', 'Data kalibrasi alat ukur', 'kal'],
  ['/admin/recom', 'Recom', 'Commissioning dan Re-commissioning unit', 'rec'],
  ['/admin/sertifikat', 'Sertifikat', 'Sertifikat dan SIO', 'ser'],
  ['/admin/import', 'Data & Excel', 'Data & Excel', 'xls'],
];

export default function AdminNav() {
  const path = usePathname();
  const router = useRouter();
  const navRef = useRef(null);

  // Menu aktif digeser ke tengah layar (penting di HP).
  useEffect(() => {
    const el = navRef.current && navRef.current.querySelector('.on');
    if (el && navRef.current.scrollWidth > navRef.current.clientWidth) {
      navRef.current.scrollTo({ left: el.offsetLeft - navRef.current.clientWidth / 2 + el.clientWidth / 2, behavior: 'auto' });
    }
  }, [path]);

  async function logout() {
    await fetch('/api/logout', { method: 'POST' });
    router.replace('/login');
    router.refresh();
  }

  return (
    <header className="topbar tb2">
      <div className="tb2-in">
        <div className="tb2-left"><Logos size="xs" /></div>
        <nav className="tb2-nav" aria-label="Menu admin" ref={navRef}>
          {ITEMS.map(([href, label, title, ic]) => {
            const on = href === '/admin' ? path === href : path.startsWith(href);
            return (
              <Link key={href} href={href} title={title} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined}>
                {ICON[ic]}<span>{label}</span>
              </Link>
            );
          })}
        </nav>
        <button type="button" className="tb2-circle" onClick={logout} aria-label="Keluar" title="Keluar">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>
        </button>
      </div>
    </header>
  );
}
