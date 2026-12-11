'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [
  ['/admin/kalibrasi', 'Data kalibrasi'],
  ['/admin/kalibrasi/alat', 'Kelola alat'],
  ['/admin/kalibrasi/tag', 'Tag peringatan'],
];

export default function KalibrasiTabs() {
  const path = usePathname();
  return (
    <nav className="p2h-tabs noprint" aria-label="Menu kalibrasi">
      {TABS.map(([href, label]) => (
        <Link key={href} href={href} className={path === href ? 'on' : ''} aria-current={path === href ? 'page' : undefined}>{label}</Link>
      ))}
    </nav>
  );
}
