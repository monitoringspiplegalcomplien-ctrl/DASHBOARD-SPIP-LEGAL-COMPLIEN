import Link from 'next/link';
import { isUnlocked } from '@/lib/guard';
import { LockScreen, RelockButton } from '@/components/MappingLock';
import SertEditor from '@/components/SertEditor';
import { loadSertById } from '@/lib/sertifikat';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
export const metadata = { title: 'Edit sertifikat keahlian' };

export default async function Page({ searchParams }) {
  if (!(await isUnlocked())) return <LockScreen title="Edit sertifikat terkunci" />;
  const id = Number((Array.isArray(searchParams?.id) ? searchParams.id[0] : searchParams?.id) || 0);
  const row = Number.isInteger(id) && id > 0 ? await loadSertById(id).catch(() => null) : null;
  if (!row) return <div className="card empty"><p className="muted">Sertifikat tidak ditemukan.</p><Link className="btn" href="/admin/import?tab=sertifikat">Kembali</Link></div>;
  return (
    <>
      <div className="page-h row" style={{ justifyContent: 'space-between' }}>
        <div><h1>Edit sertifikat</h1><p className="muted">{row.nama}</p></div>
        <RelockButton />
      </div>
      <SertEditor initial={row} />
    </>
  );
}
