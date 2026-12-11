import { fmt, pct, achClass } from '@/lib/format';

// Grafik batang horizontal untuk banyak item (mis. Detail Jenis).
// Panjang batang = jumlah plan (dibandingkan antar baris); warna: sudah inspeksi (hijau) dan belum (merah muda).
export default function HBars({ groups }) {
  if (!groups.length) return <p className="empty">Tidak ada data pada filter ini.</p>;
  const max = Math.max(1, ...groups.map((g) => g.values[0]));
  return (
    <div className="hb">
      <ul className="hb-legend" aria-hidden="true">
        <li><i style={{ background: 'var(--s2)' }} />Sudah inspeksi</li>
        <li><i style={{ background: 'var(--s1)' }} />Belum inspeksi</li>
        <li><i className="tem" />Ada temuan</li>
      </ul>
      <ol className="hb-list">
        {groups.map((g) => {
          const [plan, belum, sudah, tem, fu] = g.values;
          const ach = plan ? sudah / plan : 0;
          const w = (plan / max) * 100;
          return (
            <li className="hb-row" key={g.key} title={`${g.label}: plan ${fmt(plan)}, sudah ${fmt(sudah)}, belum ${fmt(belum)}, temuan ${fmt(tem)}, follow up ${fmt(fu)}`}>
              <div className="hb-name">{g.label}</div>
              <div className="hb-track">
                <div className="hb-bar" style={{ width: `${Math.max(w, 1.5)}%` }}>
                  {sudah > 0 && <span className="hb-seg ok" style={{ flex: sudah }}>{sudah}</span>}
                  {belum > 0 && <span className="hb-seg no" style={{ flex: belum }}>{belum}</span>}
                </div>
              </div>
              <div className="hb-num">
                <b>{fmt(sudah)}/{fmt(plan)}</b>
                <span className={`ach ${achClass(ach)}`}>{pct(ach)}</span>
                {tem > 0 ? <em className="hb-tem" title="Actual dengan temuan">{fmt(tem)} temuan</em> : null}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
