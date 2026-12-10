import KalibrasiManager from '@/components/KalibrasiManager';
import KalibrasiTabs from '@/components/KalibrasiTabs';
import { db } from '@/lib/db';
import { KAL_BY_KEY, KAL_JENIS } from '@/lib/kalibrasiShared';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
export const metadata = { title: 'Kelola alat kalibrasi' };

export default async function Page() {
  let alat = [];
  let failed = false;
  try {
    alat = await db()`SELECT id, kode, jenis_key, merk, no_seri, lokasi, is_active FROM kalibrasi_alat ORDER BY is_active DESC, jenis_key, kode`;
  } catch {
    failed = true;
  }
  const rows = alat.map((a) => ({ ...a, nama: KAL_BY_KEY[a.jenis_key] ? KAL_BY_KEY[a.jenis_key].name : a.jenis_key }));
  return (
    <>
      <div className="page-h">
        <h1>Kelola alat kalibrasi</h1>
        <p className="muted">Daftarkan alat ukur yang wajib dikalibrasi. Setelah itu catat kalibrasi dan lampirkan sertifikat di menu Data kalibrasi.</p>
      </div>
      <KalibrasiTabs />
      {failed ? (
        <div className="card empty"><p className="muted">Tabel kalibrasi belum siap. Muat ulang halaman ini setelah aplikasi dijalankan ulang, atau jalankan db/migrations/009-kalibrasi.sql.</p></div>
      ) : (
        <KalibrasiManager jenis={KAL_JENIS.map((j) => ({ key: j.key, name: j.name, bulan: j.bulan }))} alat={rows} />
      )}
    </>
  );
}
