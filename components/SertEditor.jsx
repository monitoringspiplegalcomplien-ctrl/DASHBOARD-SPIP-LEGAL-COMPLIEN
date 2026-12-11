'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import * as XLSX from 'xlsx';
import { SERT_JENIS, SERT_BY_KEY, addYears, matchSertJenis, sertErrors, sertStatus, sisaText } from '@/lib/sertShared';
import { parseSertText } from '@/lib/sertParse';
import { ocrImage, ocrPages, pageTexts } from '@/lib/pdfRead';
import { findFoto } from '@/lib/fotoDetect';
import { MAX_SERT_FILE, fetchSertUrl, uploadSertFile } from '@/lib/sertClient';

const pad = (n) => String(n).padStart(2, '0');
const blank = () => ({ nama: '', jabatan: '', jenis_key: '', bidang: '', no_sertifikat: '', penerbit: '', tgl_terbit: '', berlaku_sampai: '', catatan: '' });
const norm = (h) => String(h).toLowerCase().replace(/[^a-z0-9]/g, '');
const HEADS = {
  nama: ['nama', 'namapemegang', 'namalengkap', 'name'],
  jabatan: ['jabatan', 'posisi', 'position'],
  jenis_key: ['jenissertifikat', 'jenis', 'kategori', 'jenislisensi'],
  bidang: ['bidang', 'kualifikasi', 'kompetensi', 'skema', 'klasifikasi', 'sebagai'],
  no_sertifikat: ['nosertifikat', 'nomorsertifikat', 'nolisensi', 'nosio', 'noregistrasi', 'nomor', 'no'],
  penerbit: ['penerbit', 'lembaga', 'diterbitkanoleh', 'instansi', 'lsp'],
  tgl_terbit: ['tanggalterbit', 'tglterbit', 'diterbitkan', 'tanggalpenerbitan', 'issued'],
  berlaku_sampai: ['berlakusampai', 'masaberlaku', 'expired', 'kedaluwarsa', 'kadaluarsa', 'tanggalberakhir', 'validuntil', 'berlaku'],
  catatan: ['catatan', 'keterangan'],
};
const mapHeader = (h) => { const n = norm(h); if (!n) return null; for (const f of Object.keys(HEADS)) if (HEADS[f].includes(n)) return f; return null; };
function toIso(v) {
  if (v === '' || v == null) return '';
  if (typeof v === 'number') {
    if (v > 20000 && v < 80000) { const d = new Date(Math.round((v - 25569) * 864e5)); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; }
    return '';
  }
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${pad(+m[2])}-${pad(+m[3])}`;
  m = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})/);
  if (m) return `${m[3]}-${pad(+m[2])}-${pad(+m[1])}`;
  return '';
}
function parseSheet(wb) {
  const aoa = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: '' });
  const hi = aoa.findIndex((r) => r.filter((c) => mapHeader(c)).length >= 3);
  if (hi < 0) return { rows: [], note: 'Header tidak dikenali. Pakai template dari tombol "Template Excel".' };
  const map = aoa[hi].map(mapHeader);
  const rows = [];
  aoa.slice(hi + 1).forEach((r) => {
    if (!r.some((c) => String(c).trim())) return;
    const o = blank();
    map.forEach((f, i) => {
      if (!f) return;
      if (f === 'tgl_terbit' || f === 'berlaku_sampai') o[f] = toIso(r[i]);
      else if (f === 'jenis_key') o[f] = matchSertJenis(String(r[i] ?? '')) || 'lainnya';
      else o[f] = String(r[i] ?? '').trim();
    });
    rows.push(o);
  });
  return { rows, note: '' };
}

function downloadTemplate() {
  const ws = XLSX.utils.aoa_to_sheet([
    ['Nama', 'Jabatan', 'Jenis sertifikat', 'Bidang / kualifikasi', 'No. sertifikat', 'Penerbit', 'Tanggal terbit', 'Berlaku sampai', 'Catatan'],
    ['Budi Santoso', 'Operator Forklift', 'Lisensi K3 / SIO angkat-angkut', 'Operator forklift', 'SIO/123/2024', 'Kemnaker', '2024-03-01', '2029-03-01', ''],
  ]);
  ws['!cols'] = [24, 22, 34, 26, 22, 24, 14, 14, 24].map((w) => ({ wch: w }));
  const ref = XLSX.utils.aoa_to_sheet([['Jenis sertifikat (tulis persis atau mirip)', 'Dasar / acuan masa berlaku'], ...SERT_JENIS.map((j) => [j.short, j.dasar])]);
  ref['!cols'] = [{ wch: 40 }, { wch: 120 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Sertifikat');
  XLSX.utils.book_append_sheet(wb, ref, 'Jenis & acuan');
  XLSX.writeFile(wb, 'template-sertifikat-keahlian.xlsx');
}

const isImg = (f) => /^image\/(jpeg|png)$/.test(f.type) || /\.(jpe?g|png)$/i.test(f.name);

// Editor pratinjau: upload PDF / foto sertifikat (terisi otomatis), impor Excel, atau isi manual. Mode edit: satu baris dengan id.
export default function SertEditor({ initial = null }) {
  const router = useRouter();
  const editId = initial ? initial.id : null;
  const [rows, setRows] = useState(initial ? [{ ...blank(), ...initial, _file: initial.file_id || null }] : [blank()]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [srcs, setSrcs] = useState([]);
  const fileRef = useRef(null);
  const xlsRef = useRef(null);
  const [viewer, setViewer] = useState(null);

  const set = (i, k) => (e) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: e.target.value } : r)));
  const setJenis = (i) => (e) => setRows((rs) => rs.map((r, j) => {
    if (j !== i) return r;
    const key = e.target.value;
    const n = { ...r, jenis_key: key };
    if (!r.berlaku_sampai && r.tgl_terbit && SERT_BY_KEY[key] && SERT_BY_KEY[key].tahun) n.berlaku_sampai = addYears(r.tgl_terbit, SERT_BY_KEY[key].tahun);
    return n;
  }));
  const del = (i) => setRows((rs) => (rs.length > 1 ? rs.filter((_, j) => j !== i) : [blank()]));
  const view = rows.map((r) => ({ r, err: sertErrors(r), st: sertStatus(r.berlaku_sampai) }));
  const nErr = view.filter((v) => v.err.length).length;
  const cnt = { ok: 0, soon: 0, exp: 0 };
  view.forEach((v) => { if (cnt[v.st.key] !== undefined) cnt[v.st.key] += 1; });

  async function onFiles(e) {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    setBusy(true);
    const newRows = []; const newSrcs = []; const notes = [];
    for (const f of files) {
      try {
        const si = srcs.length + newSrcs.length;
        const src = { file: f, url: URL.createObjectURL(f), foto: null, fotoUrl: '' };
        newSrcs.push(src);
        const accept = (t) => !!parseSertText(t);
        const pages = [];
        if (isImg(f)) {
          setMsg({ type: '', text: `OCR ${f.name}… (sekitar 5–15 detik)` });
          pages.push({ page: 1, text: await ocrImage(f, accept), ocr: true });
        } else {
          const texts = await pageTexts(f);
          const scan = texts.map((t, i) => (t.replace(/\s+/g, '').length < 40 ? i + 1 : 0)).filter(Boolean).slice(0, 40);
          let ocr = {};
          if (scan.length) ocr = await ocrPages(f, scan, (k, n) => setMsg({ type: '', text: `OCR ${f.name}: halaman ${k} dari ${n}… (sekitar 5–10 detik per halaman, mohon tunggu)` }), accept);
          texts.forEach((t, i) => pages.push({ page: i + 1, text: scan.includes(i + 1) ? ocr[i + 1] || '' : t, ocr: scan.includes(i + 1) }));
        }
        setMsg({ type: '', text: `Mencari pas foto di ${f.name}…` });
        src.foto = await findFoto(f);
        if (src.foto) src.fotoUrl = URL.createObjectURL(src.foto);
        let made = 0;
        const label = (p) => (p.ocr ? 'Hasil OCR, periksa ulang' : '');
        const parsed = pages.map((p) => ({ p, r: parseSertText(p.text) }));
        const full = parsed.filter((x) => x.r && x.r.berlaku_sampai);
        // Satu sertifikat sering terdiri dari 2 halaman (depan: nama dan nomor, belakang: tanggal ditetapkan). Bila kurang dari 2 halaman
        // yang lengkap, seluruh teks file (maks 4 halaman) dibaca sebagai satu sertifikat.
        const merged = full.length < 2 && pages.length > 1 && pages.length <= 4 ? parseSertText(pages.map((p) => p.text).join('\n')) : null;
        if (merged && merged.berlaku_sampai) {
          newRows.push({ ...blank(), ...merged, catatan: [merged.catatan, pages.some((p) => p.ocr) ? 'Hasil OCR, periksa ulang' : ''].filter(Boolean).join('. '), _src: si, _page: 1 });
          made += 1;
        } else {
          parsed.forEach(({ p, r }) => {
            if (r) {
              newRows.push({ ...blank(), ...r, catatan: [r.catatan, label(p)].filter(Boolean).join('. '), _src: si, _page: p.page });
              made += 1;
            }
          });
        }
        if (!made) newRows.push({ ...blank(), jenis_key: 'lainnya', catatan: `${f.name}: isi belum terbaca, isi manual sambil melihat file`, _src: si, _page: 1 });
        notes.push(made ? `${f.name}: ${made} sertifikat terisi otomatis. Periksa nama, jenis, nomor, dan tanggal.` : `${f.name}: isi tidak terbaca otomatis, isi manual.`);
        if (f.size > MAX_SERT_FILE) notes.push(`${f.name} lebih dari 25 MB, datanya disimpan tanpa lampiran file.`);
      } catch (err) {
        const why = String((err && err.message) || err || '').slice(0, 120);
        notes.push(/ocr-load/.test(why) ? `${f.name}: OCR butuh koneksi internet dan gagal dimuat. Isi manual.` : `${f.name}: gagal dibaca otomatis (${why || 'tidak diketahui'}). Baris kosong dibuat, isi manual lalu simpan.`);
        // Tetap sediakan baris kosong yang terhubung ke file, supaya tetap bisa diisi manual dan disimpan.
        if (newSrcs.length > newRows.filter((r) => r._src !== undefined).length) newRows.push({ ...blank(), jenis_key: 'lainnya', _src: srcs.length + newSrcs.length - 1, _page: 1 });
      }
    }
    setSrcs((s) => [...s, ...newSrcs]);
    setRows((rs) => {
      const keep = rs.length === 1 && !rs[0].nama && !rs[0].berlaku_sampai && !editId ? [] : rs;
      return editId ? [{ ...rs[0], ...newRows[0], _src: newRows[0] && newRows[0]._src, _page: newRows[0] && newRows[0]._page }] : [...keep, ...newRows].slice(0, 300);
    });
    setMsg({ type: 'ok', text: notes.join(' ') });
    setBusy(false);
  }

  async function onXls(e) {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const { rows: got, note } = parseSheet(XLSX.read(await f.arrayBuffer(), { type: 'array', cellDates: false }));
      if (!got.length) return setMsg({ type: 'err', text: note || 'Tidak ada baris data pada file.' });
      setRows((rs) => [...(rs.length === 1 && !rs[0].nama && !rs[0].berlaku_sampai ? [] : rs), ...got].slice(0, 300));
      setMsg({ type: 'ok', text: `${got.length} baris dibaca dari ${f.name}. Periksa dan edit di pratinjau, lalu simpan.` });
    } catch {
      setMsg({ type: 'err', text: 'File tidak bisa dibaca. Pakai .xlsx atau .xls.' });
    }
  }

  function openExisting(id) {
    setViewer({ url: `/api/admin/sertifikat/file?id=${id}&view=1`, page: 1, name: 'File sertifikat', img: false });
  }

  async function save() {
    setBusy(true);
    setMsg({ type: '', text: '' });
    try {
      const ids = {};
      const fotos = {};
      const gagal = [];
      const used = [...new Set(rows.map((r) => r._src).filter((x) => x !== undefined && x !== null))];
      // Unggah file bersifat tambahan: bila gagal, data tetap disimpan tanpa lampiran supaya hasil edit tidak hilang.
      for (const si of used) {
        const s = srcs[si];
        if (!s) continue;
        if (s.file.size > MAX_SERT_FILE) { gagal.push(`${s.file.name} (lebih dari 25 MB)`); continue; }
        setMsg({ type: '', text: `Mengunggah ${s.file.name}…` });
        try {
          const up = await uploadSertFile(s.file);
          if (up.locked) { router.refresh(); return; }
          if (up.id) ids[si] = up.id; else gagal.push(s.file.name);
        } catch {
          gagal.push(s.file.name);
        }
      }
      for (const si of used) {
        const s = srcs[si];
        if (!s || !s.foto) continue;
        try {
          const up = await uploadSertFile(new File([s.foto], `foto-${s.file.name.replace(/\.[^.]+$/, '')}.jpg`, { type: 'image/jpeg' }));
          if (up.id) fotos[si] = up.id;
        } catch { /* foto bersifat tambahan */ }
      }
      const payload = rows.map((r) => {
        const { _src, _page, _file, nrp, ...rest } = r;
        return { ...rest, file_id: _src !== undefined && ids[_src] ? ids[_src] : (_file || undefined), file_page: _page, foto_id: _src !== undefined && fotos[_src] ? fotos[_src] : undefined };
      });
      const res = await fetch('/api/admin/sertifikat', {
        method: editId ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editId ? { id: editId, ...payload[0] } : { rows: payload }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 423) { router.refresh(); return; }
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan.');
      setMsg({ type: 'ok', text: `${editId ? 'Perubahan tersimpan.' : `${data.saved} sertifikat tersimpan.`}${gagal.length ? ` File tidak terlampir: ${gagal.join(', ')}. Buka menu Edit lalu upload ulang filenya bila perlu.` : ''}` });
      setTimeout(() => router.push('/admin/import?tab=sertifikat'), gagal.length ? 3500 : 800);
    } catch (e) {
      setMsg({ type: 'err', text: e.message });
    }
    setBusy(false);
  }

  return (
    <div className="uji-ed">
      <div className="row uji-bar noprint">
        {!editId && <button type="button" className="btn" onClick={() => setRows((r) => [...r, blank()])}>+ Tambah baris</button>}
        {!editId && <button type="button" className="btn" onClick={() => setRows((rs) => { const k = rs.filter((r) => r.nama || r.berlaku_sampai || r.no_sertifikat); return k.length ? k : [blank()]; })}>Hapus baris kosong</button>}
        <button type="button" className="btn primary" disabled={busy} onClick={() => fileRef.current && fileRef.current.click()}>{editId ? 'Ganti file / baca ulang' : 'Upload PDF / foto sertifikat'}</button>
        <input ref={fileRef} type="file" accept="application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png" multiple={!editId} hidden onChange={onFiles} />
        {!editId && <button type="button" className="btn" onClick={() => xlsRef.current && xlsRef.current.click()}>Impor Excel</button>}
        <input ref={xlsRef} type="file" accept=".xlsx,.xls,.csv" hidden onChange={onXls} />
        {!editId && <button type="button" className="btn" onClick={downloadTemplate}>Template Excel</button>}
        <Link className="btn" href="/admin/import?tab=sertifikat">Batal</Link>
      </div>

      <div className="uji-sum" aria-live="polite">
        <b>Pratinjau {rows.length} baris</b>
        <span className="pill st-ok">Berlaku {cnt.ok}</span>
        <span className="pill st-soon">Segera habis {cnt.soon}</span>
        <span className="pill st-exp">Kedaluwarsa {cnt.exp}</span>
        {nErr > 0 && <span className="pill st-err">{nErr} baris perlu diperbaiki</span>}
      </div>
      {msg.text && <p className={msg.type === 'ok' ? 'uji-ok' : 'ck-err'} role="status">{msg.text}</p>}

      <div className="tscroll uji-tbl">
        <table>
          <thead>
            <tr>
              <th className="no">No</th><th>Nama</th><th>Jabatan</th><th>Jenis sertifikat</th><th>Bidang / kualifikasi</th><th>No. sertifikat</th><th>Penerbit</th>
              <th>Tanggal terbit</th><th>Berlaku sampai</th><th>Catatan</th><th>Status</th><th>File</th><th />
            </tr>
          </thead>
          <tbody>
            {view.map(({ r, err, st }, i) => (
              <tr key={i} className={err.length ? 'uji-bad' : ''}>
                <td className="no">{i + 1}</td>
                <td><input style={{ minWidth: 160 }} value={r.nama} onChange={set(i, 'nama')} aria-label={`nama baris ${i + 1}`} /></td>
                <td><input style={{ minWidth: 130 }} value={r.jabatan} onChange={set(i, 'jabatan')} aria-label={`jabatan baris ${i + 1}`} /></td>
                <td>
                  <select value={r.jenis_key} onChange={setJenis(i)} aria-label={`jenis baris ${i + 1}`}>
                    <option value="">(pilih)</option>
                    {SERT_JENIS.map((j) => <option key={j.key} value={j.key}>{j.short}</option>)}
                  </select>
                </td>
                <td><input style={{ minWidth: 150 }} value={r.bidang} onChange={set(i, 'bidang')} aria-label={`bidang baris ${i + 1}`} /></td>
                <td><input style={{ minWidth: 130 }} value={r.no_sertifikat} onChange={set(i, 'no_sertifikat')} aria-label={`nomor baris ${i + 1}`} /></td>
                <td><input style={{ minWidth: 150 }} value={r.penerbit} onChange={set(i, 'penerbit')} aria-label={`penerbit baris ${i + 1}`} /></td>
                <td><input type="date" value={r.tgl_terbit} onChange={set(i, 'tgl_terbit')} aria-label={`tanggal terbit baris ${i + 1}`} /></td>
                <td><input type="date" value={r.berlaku_sampai} onChange={set(i, 'berlaku_sampai')} aria-label={`berlaku sampai baris ${i + 1}`} /></td>
                <td><input style={{ minWidth: 170 }} value={r.catatan} onChange={set(i, 'catatan')} aria-label={`catatan baris ${i + 1}`} /></td>
                <td className="uji-st">
                  {err.length ? <span className="pill st-err" title={err.join('. ')}>{err[0]}</span> : (
                    <>
                      <span className={`pill st-${st.key}`}>{st.label}</span>
                      <small>{sisaText(st.days)}</small>
                    </>
                  )}
                </td>
                <td>
                  {r._src !== undefined && srcs[r._src] && srcs[r._src].fotoUrl ? <img src={srcs[r._src].fotoUrl} alt="Foto terdeteksi" title="Pas foto terdeteksi otomatis" style={{ width: 30, height: 40, objectFit: 'cover', borderRadius: 3, marginRight: 6, verticalAlign: 'middle' }} /> : null}
                  {r._src !== undefined && srcs[r._src]
                    ? <button type="button" className="btn sm" onClick={() => setViewer({ url: srcs[r._src].url, page: r._page || 1, name: srcs[r._src].file.name, img: isImg(srcs[r._src].file) })}>Lihat</button>
                    : r._file ? <button type="button" className="btn sm" onClick={() => openExisting(r._file)}>Buka</button> : <span className="muted">–</span>}
                </td>
                <td>{!editId && <button type="button" className="btn sm" onClick={() => del(i)} aria-label={`Hapus baris ${i + 1}`}>×</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {viewer && (
        <div className="pv-back" role="dialog" aria-modal="true" aria-label="File sertifikat" onClick={(e) => e.target === e.currentTarget && setViewer(null)}>
          <div className="pv-modal">
            <div className="pv-head"><b>{viewer.name}{viewer.img ? '' : ` · halaman ${viewer.page}`}</b><button type="button" className="btn sm" onClick={() => setViewer(null)}>Tutup</button></div>
            {viewer.img
              // eslint-disable-next-line @next/next/no-img-element
              ? <img alt="Sertifikat" src={viewer.url} style={{ flex: 1, objectFit: 'contain', width: '100%', minHeight: 0 }} />
              : <iframe title="PDF" src={`${viewer.url}#page=${viewer.page}&view=FitH`} style={{ flex: 1, border: 0, width: '100%' }} />}
          </div>
        </div>
      )}

      <div className="row noprint" style={{ marginTop: 12 }}>
        <button type="button" className="btn primary" disabled={busy || nErr > 0 || !rows.length} onClick={save}>{busy ? 'Menyimpan…' : editId ? 'Simpan perubahan' : `Simpan ${rows.length} sertifikat`}</button>
        <span className="muted small">Status dihitung dari tanggal &quot;Berlaku sampai&quot; di sertifikat. Hasil baca otomatis (terutama OCR) bisa keliru, jadi periksa sebelum disimpan. Data belum tersimpan sebelum tombol ini ditekan.</span>
      </div>
    </div>
  );
}
