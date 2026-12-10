import { isUnlocked } from '@/lib/guard';
import { LockScreen, RelockButton } from '@/components/MappingLock';
import SertEditor from '@/components/SertEditor';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
export const metadata = { title: 'Tambah sertifikat keahlian' };

export default async function Page() {
  if (!(await isUnlocked())) return <LockScreen title="Input sertifikat terkunci" />;
  return (
    <>
      <div className="page-h row" style={{ justifyContent: 'space-between' }}>
        <div>
          <h1>Tambah sertifikat keahlian</h1>
          <p className="muted">Upload PDF atau foto sertifikat (kolom terisi otomatis), impor Excel, atau isi manual. Semua tampil di pratinjau yang bisa diedit sebelum disimpan.</p>
        </div>
        <RelockButton />
      </div>
      <SertEditor />
    </>
  );
}
