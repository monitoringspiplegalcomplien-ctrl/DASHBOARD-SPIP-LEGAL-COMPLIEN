import PdfLink from '@/components/PdfLink';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { loadHistory, statusOf, sisaText } from '@/lib/ujiriksa';
import { fmtDate } from '@/lib/format';
import UjiDelete from '@/components/UjiDelete';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
export const metadata = { title: 'Riwayat uji riksa' };

export default async function Page({ searchParams }) {
  const key = String((searchParams && searchParams.key) || '').slice(0, 200);
  if (!key) notFound();
  const rows = await loadHistory({ unitKey: key });
  if (!rows.length) notFound();
  const h = rows[0];
  return (
    <>
      <div className="page-h">
        <p className="small"><Link href="/admin/uji-riksa">← Semua uji riksa</Link></p>
        <h1>{h.kode_unit ? `${h.kode_unit} · ` : ''}{h.jenis_alat}</h1>
        <p className="muted">{[h.merk_type, h.no_seri && `No. seri ${h.no_seri}`, h.kapasitas, h.lokasi].filter(Boolean).join(' · ')}</p>
      </div>
      <div className="tscroll">
        <table>
          <thead><tr><th className="no">No</th><th>No. surat</th><th>Pemeriksaan</th><th>Tanggal uji</th><th>Berlaku sampai</th><th>Sisa</th><th>Status</th><th>Penerbit / PJK3</th><th>Catatan</th><th>PDF</th><th /></tr></thead>
          <tbody>
            {rows.map((r, i) => {
              const st = i === 0 ? statusOf(r.berlaku_sampai) : { key: 'old', label: 'Diganti', days: null };
              return (
                <tr key={r.id}>
                  <td className="no">{i + 1}</td>
                  <td>{r.no_surat || '–'}</td>
                  <td>{r.jenis_pemeriksaan || '–'}</td>
                  <td>{r.tanggal_uji ? fmtDate(r.tanggal_uji) : '–'}</td>
                  <td><b>{fmtDate(r.berlaku_sampai)}</b></td>
                  <td>{i === 0 ? sisaText(st.days) : '–'}</td>
                  <td><span className={`pill st-${st.key}`}>{i === 0 ? st.label : 'Riwayat'}</span></td>
                  <td>{r.penerbit || '–'}</td>
                  <td>{r.catatan || '–'}</td>
                  <td>{r.file_id ? <PdfLink id={r.file_id} page={r.file_page || 1} /> : '–'}</td>
                  <td><Link className="btn sm" href={`/admin/uji-riksa/edit?id=${r.id}`}>Edit</Link> <UjiDelete id={r.id} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="muted small">Baris teratas adalah sertifikat yang sedang berlaku untuk unit ini. Menghapus butuh kunci yang sama dengan Mapping.</p>
    </>
  );
}
