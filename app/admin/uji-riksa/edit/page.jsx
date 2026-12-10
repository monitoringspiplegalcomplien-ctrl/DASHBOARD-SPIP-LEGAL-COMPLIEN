import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { isUnlocked } from '@/lib/guard';
import { LockScreen, RelockButton } from '@/components/MappingLock';
import UjiEditForm from '@/components/UjiEditForm';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
export const metadata = { title: 'Edit uji riksa' };

export default async function Page({ searchParams }) {
  if (!(await isUnlocked())) return <LockScreen title="Edit uji riksa terkunci" hint="Masukkan kata sandi untuk mengubah data uji riksa." />;
  const id = Number((searchParams && searchParams.id) || 0);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const rows = await db()`
    SELECT id, kode_unit, jenis_alat, merk_type, no_seri, kapasitas, lokasi, no_surat, jenis_pemeriksaan,
           tanggal_uji::text AS tanggal_uji, berlaku_sampai::text AS berlaku_sampai, penerbit, catatan
      FROM uji_riksa WHERE id = ${id}`;
  if (!rows[0]) notFound();
  const r = rows[0];
  return (
    <>
      <div className="page-h row" style={{ justifyContent: 'space-between' }}>
        <h1>Edit uji riksa · {r.kode_unit || r.jenis_alat}</h1>
        <RelockButton />
      </div>
      <UjiEditForm id={r.id} initial={r} backHref="/admin/uji-riksa" />
    </>
  );
}
