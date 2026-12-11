'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [
  ['/admin/p2h', 'Hasil P2H unit'],
  ['/admin/p2h/temuan', 'Temuan P2H'],
  ['/admin/p2h/unit', 'Unit dan QR P2H'],
];

// Sub-menu modul P2H di halaman admin.
export default function P2hTabs() {
  const path = usePathname();
  return (
    <nav className="p2h-tabs noprint" aria-label="Menu P2H">
      {TABS.filter(([href]) => href !== '/admin/p2h/unit' || path === href).map(([href, label]) => (
        <Link key={href} href={href} className={path === href ? 'on' : ''} aria-current={path === href ? 'page' : undefined}>{label}</Link>
      ))}
      <a href="/p2h" target="_blank" rel="noreferrer" className="p2h-op">Halaman operator ↗</a>
    </nav>
  );
}
