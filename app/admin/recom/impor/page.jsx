import Link from 'next/link';
import { isUnlocked } from '@/lib/guard';
import { LockScreen, RelockButton } from '@/components/MappingLock';
import RecomImport from '@/components/RecomImport';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
export const metadata = { title: 'Impor Commissioning dan Re-commissioning' };

export default async function Page() {
  if (!(await isUnlocked())) return <LockScreen title="Impor recom terkunci" />;
  return (
    <>
      <div className="page-h row" style={{ justifyContent: 'space-between' }}>
        <div>
          <h1>Impor Commissioning dan Re-commissioning</h1>
          <p className="muted">Pilih file Excel monitoring (satu sheet per area: Unit Hauling, Road Maintenance, Support, Tidak Bergerak, dst). Kolom dikenali dari judulnya: CODE NO KPP, MERK &amp; MODEL, PERUSAHAAN, KM/HM, Tanggal Re-commissioning, Deviasi, Kode Bahaya, PIC, Tanggal Lulus, Status Follow Up, Status Recom, Tanggal Upload E-DRIVE. Sheet SUMMARY dilewati.</p>
        </div>
        <div className="row"><Link className="btn" href="/admin/recom">Kembali</Link><RelockButton /></div>
      </div>
      <RecomImport />
    </>
  );
}
