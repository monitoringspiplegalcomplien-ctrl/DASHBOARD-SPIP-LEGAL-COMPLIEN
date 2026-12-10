import { db } from '@/lib/db';
import { isUnlocked } from '@/lib/guard';
import { LockScreen, RelockButton } from '@/components/MappingLock';
import UjiEditor from '@/components/UjiEditor';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
export const metadata = { title: 'Tambah uji riksa' };

export default async function Page() {
  if (!(await isUnlocked())) return <LockScreen title="Input uji riksa terkunci" />;
  const codes = await db()`SELECT DISTINCT kode_aset FROM assets WHERE kode_aset <> '' ORDER BY 1`;
  return (
    <>
      <div className="page-h row" style={{ justifyContent: 'space-between' }}>
        <div>
          <h1>Tambah uji riksa peralatan</h1>
          <p className="muted">Isi manual, impor Excel, atau muat draf. Semua tampil di pratinjau yang bisa diedit sebelum disimpan.</p>
        </div>
        <RelockButton />
      </div>
      <UjiEditor knownCodes={codes.map((c) => c.kode_aset)} />
    </>
  );
}
