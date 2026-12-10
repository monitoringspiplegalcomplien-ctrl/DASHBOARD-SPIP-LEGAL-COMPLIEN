import Link from 'next/link';
import { isUnlocked } from '@/lib/guard';
import { LockScreen, RelockButton } from '@/components/MappingLock';
import MappingView from './views/MappingView';
import QrView from './views/QrView';
import ChecklistView from './views/ChecklistView';
import ToolsView from './views/ToolsView';
import SertView from './views/SertView';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
export const metadata = { title: 'Data & Excel' };

const TABS = [
  ['excel', 'Data & Excel', ToolsView],
  ['mapping', 'Mapping', MappingView],
  ['qr', 'QR', QrView],
  ['checklist', 'Checklist', ChecklistView],
  ['sertifikat', 'Sertifikat', SertView],
];

// Satu halaman terkunci untuk Data & Excel, Mapping, QR, Checklist, dan pengelolaan sertifikat.
export default async function Page({ searchParams }) {
  if (!(await isUnlocked())) return <LockScreen title="Data & Excel terkunci" hint="Masukkan kata sandi untuk membuka Data & Excel, Mapping, QR, Checklist, dan pengelolaan sertifikat." />;
  const sp = searchParams || {};
  const want = Array.isArray(sp.tab) ? sp.tab[0] : sp.tab;
  const cur = TABS.find((t) => t[0] === want) || TABS[0];
  const View = cur[2];
  return (
    <>
      <div className="page-h row spread noprint">
        <h1>Data &amp; Excel</h1>
        <RelockButton />
      </div>
      <nav className="row noprint" aria-label="Bagian Data & Excel" style={{ flexWrap: 'wrap', marginBottom: 12 }}>
        {TABS.map(([k, label]) => (
          <Link key={k} className={`chip${k === cur[0] ? ' on' : ''}`} href={`/admin/import${k === 'excel' ? '' : `?tab=${k}`}`} aria-current={k === cur[0] ? 'page' : undefined}>{label}</Link>
        ))}
      </nav>
      <View searchParams={sp} />
    </>
  );
}
