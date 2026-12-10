// Kerangka yang langsung tampil saat berpindah halaman, sementara data dimuat.
export default function Loading() {
  return (
    <div className="skel" aria-busy="true" aria-label="Memuat halaman">
      <div className="skel-box skel-filter" />
      <div className="skel-row">
        <div className="skel-box skel-tile" /><div className="skel-box skel-tile" /><div className="skel-box skel-tile" /><div className="skel-box skel-tile" />
      </div>
      <div className="skel-box skel-chart" />
      <div className="skel-box skel-table" />
    </div>
  );
}
