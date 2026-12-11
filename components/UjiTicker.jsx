import Link from 'next/link';
import { loadLatest, sisaText } from '@/lib/ujiriksa';
import { fmtDate } from '@/lib/format';

// Teks berjalan peringatan uji riksa di semua halaman admin. Diam bila tidak ada yang bermasalah atau tabel belum ada.
export default async function UjiTicker() {
  let rows = [];
  try {
    rows = (await loadLatest()).filter((r) => r.st.key === 'exp' || r.st.key === 'soon');
  } catch {
    return null;
  }
  if (!rows.length) return null;
  const exp = rows.filter((r) => r.st.key === 'exp').length;
  const soon = rows.length - exp;
  const items = rows.map((r) => (
    <span key={r.unit_key} className={`tk-item ${r.st.key}`}>
      <b>{r.kode_unit || r.no_seri || r.jenis_alat}</b> {r.jenis_alat}{' '}
      {r.st.key === 'exp' ? 'kedaluwarsa' : 'segera habis'} {fmtDate(r.berlaku_sampai)} ({sisaText(r.st.days)})
    </span>
  ));
  return (
    <Link href="/admin/uji-riksa" className="uji-ticker noprint" aria-label="Peringatan uji riksa, buka daftar">
      <span className="tk-label">
        Uji riksa{exp > 0 ? <span className="pill st-exp">{exp} kedaluwarsa</span> : null}{soon > 0 ? <span className="pill st-soon">{soon} segera habis</span> : null}
      </span>
      <span className="tk-view">
        <span className="tk-track">
          <span className="tk-run">{items}</span>
          <span className="tk-run" aria-hidden="true">{items}</span>
        </span>
      </span>
    </Link>
  );
}
