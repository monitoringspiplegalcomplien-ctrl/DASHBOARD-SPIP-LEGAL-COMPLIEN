import { db } from '@/lib/db';
import Link from 'next/link';
import ImportClient from '../ImportClient';
import DownloadCenter from '@/components/DownloadCenter';
import { filterOptions } from '@/lib/stats';
import { jakartaToday } from '@/lib/format';
import ChecklistImport from '@/components/ChecklistImport';
import RecomAction from '@/components/RecomAction';
import KalibrasiSertImport from '@/components/KalibrasiSertImport';
import { KalibrasiExcelImport, P2hExcelImport } from '@/components/KalP2hImport';
import { loadTemplates } from '@/lib/checklistStore';


export default async function ToolsView() {
  const options = await filterOptions();
  const cls = (await loadTemplates({ withHidden: true })).map((t) => ({ k: t.k, n: t.n }));
  const today = jakartaToday();
  const recomAreas = await db()`SELECT DISTINCT area FROM recom_unit WHERE area <> '' ORDER BY area`.then((r) => r.map((x) => x.area)).catch(() => []);
  const kalAlat = await db()`SELECT id, kode, jenis_key, merk, no_seri FROM kalibrasi_alat WHERE is_active ORDER BY kode`.then((r) => r.map((x) => ({ id: Number(x.id), kode: x.kode, jenis_key: x.jenis_key, merk: x.merk, no_seri: x.no_seri }))).catch(() => []);
  const p2hKodes = await db()`SELECT kode FROM p2h_unit WHERE is_active`.then((r) => r.map((x) => x.kode)).catch(() => []);
  const [c] = await db()`
    SELECT COUNT(*)::int AS total,
           COUNT(*) FILTER (WHERE is_active)::int AS aktif,
           (SELECT COUNT(*)::int FROM inspections WHERE kind = 'inspeksi') AS inspeksi
      FROM assets`;

  return (
    <>
      <p className="muted">
        {c.aktif.toLocaleString('id-ID')} aset aktif dari {c.total.toLocaleString('id-ID')} aset · {c.inspeksi.toLocaleString('id-ID')} inspeksi tersimpan.
      </p>

      <section className="card" id="pusat-impor">
        <h2>Pusat impor data</h2>
        <p className="muted">Semua data yang bisa dimasukkan lewat Excel ada di sini. Tiap impor menampilkan pratinjau dulu sebelum disimpan, dan data yang sama tidak digandakan.</p>
        <div className="tscroll">
          <table className="gt-fit">
            <thead><tr><th className="l">Data</th><th className="l">Cara impor</th><th>Template</th></tr></thead>
            <tbody>
              <tr><td className="l"><b>Aset, Mapping, QR</b></td><td className="l"><a href="#impor-aset">Impor dari Excel</a> di bawah</td><td><a href="/api/admin/export?type=template">Unduh</a></td></tr>
              <tr><td className="l"><b>Checklist</b></td><td className="l"><a href="#impor-checklist">Impor daftar checklist</a> di bawah</td><td><a href="/api/admin/export?type=checklist-template">Unduh</a></td></tr>
              <tr><td className="l"><b>Uji riksa</b></td><td className="l"><Link href="/admin/uji-riksa/tambah">Tambah / impor / upload PDF</Link></td><td><a href="/api/admin/export?type=ujiriksa-template">Unduh</a></td></tr>
              <tr><td className="l"><b>Sertifikat dan SIO</b></td><td className="l"><Link href="/admin/import?tab=sertifikat">Tab Sertifikat</Link> (Excel atau upload PDF)</td><td>di tab Sertifikat</td></tr>
              <tr><td className="l"><b>Recom</b></td><td className="l"><Link href="/admin/recom/impor">Impor Excel monitoring recom</Link></td><td>pakai file monitoring recom</td></tr>
              <tr><td className="l"><b>Kalibrasi</b></td><td className="l"><a href="#impor-kalibrasi">Impor Excel alat dan riwayat</a> di bawah</td><td><a href="/api/admin/export?type=kalibrasi-template">Unduh</a></td></tr>
              <tr><td className="l"><b>Unit P2H</b></td><td className="l"><a href="#impor-p2h">Impor Excel unit</a> di bawah</td><td><a href="/api/admin/export?type=p2h-template">Unduh</a></td></tr>
              <tr><td className="l"><b>Dashboard, Achievement, Riwayat, Temuan</b></td><td className="l muted">Dihitung otomatis dari data inspeksi, jadi tidak diimpor. Inspeksi lama dapat dimasukkan lewat kolom First / Last Inspection dan Ada Temuan pada impor aset.</td><td>–</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="card" id="impor-aset">
        <h2>Impor dari Excel</h2>
        <p className="muted">
          Pakai ekspor dari dashboard Tableau (tab Mapping Detail Jenis &amp; Lokasi) atau template di bawah. Header dikenali otomatis. Setiap aset baru otomatis mendapat link dan QR sendiri.
        </p>
        <ImportClient />
      </section>

      <section className="card" id="impor-checklist">
        <h2>Impor daftar checklist dari Excel</h2>
        <p className="muted">
          Tambah banyak checklist sekaligus atau perbarui poin checklist yang sudah ada. Kolom: Item SPIP, Dasar regulasi / acuan, Poin pemeriksaan (satu per baris), dan Kata kunci jenis aset. Pratinjau tampil sebelum disimpan.
        </p>
        <ChecklistImport existing={cls} />
      </section>

      <section className="card">
        <h2>Commissioning dan Re-commissioning unit</h2>
        <p className="muted">Impor Excel monitoring recommissioning (satu sheet per area) atau tambah unit satu per satu. Masa berlaku dihitung otomatis.</p>
        <div className="row">
          <Link className="btn primary" href="/admin/recom/impor">Impor dari Excel</Link>
          <RecomAction areas={recomAreas} />
          <Link className="btn" href="/admin/recom">Lihat status</Link>
        </div>
      </section>

      <section className="card" id="impor-kalibrasi">
        <h2>Kalibrasi alat ukur</h2>
        <p className="muted">Kelola daftar alat dan cetak tag peringatan untuk alat yang belum dikalibrasi atau expired.</p>
        <div className="row">
          <Link className="btn primary" href="/admin/kalibrasi/alat">Kelola alat</Link>
          <Link className="btn" href="/admin/kalibrasi/tag">Tag peringatan</Link>
          <Link className="btn" href="/admin/kalibrasi">Lihat data kalibrasi</Link>
        </div>
        <h3 style={{ marginTop: 14 }}>Impor Excel alat dan riwayat kalibrasi</h3>
        <p className="muted small">Daftarkan banyak alat sekaligus, dan catat riwayat kalibrasinya bila tanggal kalibrasi dan berlaku sampai diisi. Bisa memakai hasil unduhan Excel Kalibrasi.</p>
        <KalibrasiExcelImport alat={kalAlat} />
        <h3 style={{ marginTop: 14 }}>Update dari sertifikat kalibrasi</h3>
        <p className="muted small">Upload sertifikat (PDF atau foto, maks 4 MB). Tanggal kalibrasi dan tanggal kadaluarsa dibaca otomatis, lalu dicocokkan ke alat lewat kode di nama file atau nomor seri. Alat yang belum terdaftar dibuat otomatis.</p>
        <KalibrasiSertImport alat={kalAlat} />
      </section>

      <section className="card" id="impor-p2h">
        <h2>P2H operator</h2>
        <p className="muted">Daftarkan unit P2H dan cetak QR untuk operator.</p>
        <div className="row">
          <Link className="btn primary" href="/admin/p2h/unit">Unit dan QR P2H</Link>
          <Link className="btn" href="/admin/p2h">Lihat hasil P2H</Link>
        </div>
        <h3 style={{ marginTop: 14 }}>Impor Excel unit P2H</h3>
        <p className="muted small">Kolom: Kode unit, Jenis alat, Lokasi, Keterangan. Bisa memakai hasil unduhan Excel P2H.</p>
        <P2hExcelImport kodes={p2hKodes} />
      </section>

      <section className="card">
        <h2>Sertifikat dan SIO</h2>
        <p className="muted">Tambah, upload, edit, dan hapus sertifikat atau SIO ada di tab Sertifikat.</p>
        <div className="row">
          <Link className="btn primary" href="/admin/import?tab=sertifikat">Kelola sertifikat</Link>
          <Link className="btn" href="/admin/sertifikat">Lihat status</Link>
        </div>
      </section>

      <section className="card">
        <h2>Uji riksa peralatan</h2>
        <p className="muted">Riwayat sertifikat dan masa berlaku uji riksa. Impor Excel dan upload PDF selalu tampil di pratinjau yang bisa diedit sebelum disimpan.</p>
        <div className="row">
          <Link className="btn primary" href="/admin/uji-riksa/tambah">+ Tambah / impor / upload PDF</Link>
          <Link className="btn" href="/admin/uji-riksa">Lihat status expired</Link>
        </div>
      </section>

      <DownloadCenter options={options} year={Number(today.slice(0, 4))} today={today} />
    </>
  );
}
