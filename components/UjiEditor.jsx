'use client';

import { uploadPdf, MAX_PDF } from '@/lib/pdfClient';
import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import * as XLSX from 'xlsx';
import { JENIS_PEMERIKSAAN, rowErrors, statusOf, sisaText } from '@/lib/ujiShared';
import { SAMPLE } from '@/lib/ujiSample';
import { parseCertText } from '@/lib/ujiParse';


let pdfjsPromise;
function getPdfjs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import(/* webpackIgnore: true */ '/vendor/pdf.min.mjs').then((m) => {
      m.GlobalWorkerOptions.workerSrc = '/vendor/pdf.worker.min.mjs';
      return m;
    });
  }
  return pdfjsPromise;
}

// Teks per halaman, baris dipisah berdasarkan penanda akhir baris dari PDF.
async function pageTexts(file) {
  const pdfjs = await getPdfjs();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const out = [];
  for (let i = 1; i <= doc.numPages; i += 1) {
    const page = await doc.getPage(i);
    const tc = await page.getTextContent();
    let t = '';
    tc.items.forEach((it) => { t += it.str + (it.hasEOL ? '\n' : ' '); });
    out.push(t);
  }
  return out;
}

let tessPromise;
function loadTesseract() {
  if (typeof window !== 'undefined' && window.Tesseract) return Promise.resolve(window.Tesseract);
  if (!tessPromise) {
    tessPromise = new Promise((res, rej) => {
      const el = document.createElement('script');
      el.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
      el.onload = () => res(window.Tesseract);
      el.onerror = () => { tessPromise = null; rej(new Error('ocr-load')); };
      document.head.appendChild(el);
    });
  }
  return tessPromise;
}

// OCR di browser (tesseract.js, bahasa Indonesia) untuk halaman PDF hasil scan. Mengembalikan {nomorHalaman: teks}.
async function ocrPages(file, pages, onProgress, accept) {
  const pdfjs = await getPdfjs();
  const T = await loadTesseract();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const worker = await T.createWorker('ind');
  await worker.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' }); // satu blok teks: cocok untuk formulir
  const out = {};
  try {
    for (let k = 0; k < pages.length; k += 1) {
      onProgress(k + 1, pages.length);
      const page = await doc.getPage(pages[k]);
      const vp = page.getViewport({ scale: 3 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(vp.width);
      canvas.height = Math.floor(vp.height);
      await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
      // abu-abu + kontras agar huruf scan lebih tegas (diabaikan bila browser tidak mendukung filter kanvas)
      const sharp = document.createElement('canvas');
      sharp.width = canvas.width;
      sharp.height = canvas.height;
      const sc = sharp.getContext('2d');
      sc.filter = 'grayscale(1) contrast(1.35)';
      sc.drawImage(canvas, 0, 0);
      let res = await worker.recognize(sharp);
      let text = (res && res.data && res.data.text) || '';
      if (accept && !accept(text)) {
        // percobaan kedua dengan mode satu kolom bila halaman belum terbaca sebagai sertifikat
        await worker.setParameters({ tessedit_pageseg_mode: '4' });
        res = await worker.recognize(sharp);
        const t2 = (res && res.data && res.data.text) || '';
        if (accept(t2)) text = t2;
        await worker.setParameters({ tessedit_pageseg_mode: '6' });
      }
      out[pages[k]] = text;
      canvas.width = 0;
      sharp.width = 0;
    }
  } finally {
    await worker.terminate();
  }
  return out;
}

const pad = (n) => String(n).padStart(2, '0');
const HEADS = {
  kode_unit: ['kodeunit', 'kodeaset', 'kodealat', 'nounit', 'kode'],
  jenis_alat: ['jenisalat', 'jenisobjekk3', 'jenisobjek', 'jenispesawat', 'jenis', 'equipment', 'alat'],
  merk_type: ['merktype', 'merkmodel', 'merk', 'merek', 'type', 'merekdantype'],
  no_seri: ['noseri', 'noserinounit', 'serialnumber', 'sn'],
  kapasitas: ['kapasitas', 'kapasitasswl', 'swl', 'kapasitasbobotkerja'],
  lokasi: ['lokasi', 'location'],
  no_surat: ['nosurat', 'nosertifikat', 'noket', 'nosuratketerangan', 'nosuket'],
  jenis_pemeriksaan: ['jenispemeriksaan', 'pemeriksaan'],
  tanggal_uji: ['tanggaluji', 'tglujii', 'tanggalpemeriksaan', 'tglpemeriksaan', 'tanggalinspeksi', 'dateinsp'],
  berlaku_sampai: ['berlakusampai', 'masaberlaku', 'expired', 'expdate', 'tanggalpemeriksaanberikutnya', 'nextinsp', 'berlaku'],
  penerbit: ['penerbit', 'pjk3', 'lembaga', 'diterbitkanoleh', 'instansi'],
  catatan: ['catatan', 'keterangan'],
};
const COLS = [
  ['kode_unit', 'Kode unit', 90], ['jenis_alat', 'Jenis alat', 150], ['merk_type', 'Merk / type', 150], ['no_seri', 'No. seri', 120],
  ['kapasitas', 'Kapasitas', 100], ['lokasi', 'Lokasi', 130], ['no_surat', 'No. surat / sertifikat', 170],
];
const norm = (h) => String(h).toLowerCase().replace(/[^a-z0-9]/g, '');
const blank = () => ({ kode_unit: '', jenis_alat: '', merk_type: '', no_seri: '', kapasitas: '', lokasi: '', no_surat: '', jenis_pemeriksaan: 'Berkala', tanggal_uji: '', berlaku_sampai: '', penerbit: '', catatan: '' });

function toIso(v) {
  if (v === '' || v == null) return '';
  if (typeof v === 'number') {
    if (v > 20000 && v < 80000) {
      const d = new Date(Math.round((v - 25569) * 864e5));
      return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
    }
    return '';
  }
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${pad(+m[2])}-${pad(+m[3])}`;
  m = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})/);
  if (m) return `${m[3]}-${pad(+m[2])}-${pad(+m[1])}`;
  return '';
}

function mapHeader(h) {
  const n = norm(h);
  if (!n) return null;
  for (const f of Object.keys(HEADS)) if (HEADS[f].includes(n)) return f;
  return null;
}

function parseSheet(wb) {
  const ws = wb.Sheets[wb.SheetNames[0]];
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
  let hi = aoa.findIndex((r) => r.filter((c) => mapHeader(c)).length >= 3);
  if (hi < 0) return { rows: [], note: 'Header tidak dikenali. Pakai template dari tombol "Template Excel".' };
  const map = aoa[hi].map(mapHeader);
  const rows = [];
  aoa.slice(hi + 1).forEach((r) => {
    if (!r.some((c) => String(c).trim())) return;
    const o = blank();
    o.jenis_pemeriksaan = '';
    map.forEach((f, i) => {
      if (!f) return;
      o[f] = f === 'tanggal_uji' || f === 'berlaku_sampai' ? toIso(r[i]) : String(r[i] ?? '').trim();
    });
    rows.push(o);
  });
  return { rows, note: '' };
}

export default function UjiEditor({ knownCodes = [], unlocked = true }) {
  const router = useRouter();
  const [rows, setRows] = useState([blank()]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const fileRef = useRef(null);
  const pdfRef = useRef(null);
  const [srcs, setSrcs] = useState([]); // { file, url }
  const [viewer, setViewer] = useState(null); // { url, page }
  const known = useMemo(() => new Set(knownCodes.map((c) => String(c).toUpperCase())), [knownCodes]);

  const view = rows.map((r) => ({ r, err: rowErrors(r), st: statusOf(r.berlaku_sampai) }));
  const nErr = view.filter((v) => v.err.length).length;
  const cnt = { ok: 0, soon: 0, exp: 0 };
  view.forEach((v) => { if (cnt[v.st.key] !== undefined) cnt[v.st.key] += 1; });

  const set = (i, k) => (e) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: e.target.value } : r)));
  const del = (i) => setRows((rs) => (rs.length > 1 ? rs.filter((_, j) => j !== i) : [blank()]));

  async function onFile(e) {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const wb = XLSX.read(await f.arrayBuffer(), { type: 'array', cellDates: false });
      const { rows: got, note } = parseSheet(wb);
      if (!got.length) return setMsg({ type: 'err', text: note || 'Tidak ada baris data pada file.' });
      setRows(got.slice(0, 300));
      setMsg({ type: 'ok', text: `${got.length} baris dibaca dari ${f.name}. Periksa dan edit di pratinjau, lalu simpan.` });
    } catch {
      setMsg({ type: 'err', text: 'File tidak bisa dibaca. Pakai .xlsx atau .xls.' });
    }
  }

  async function onPdf(e) {
    const files = Array.from((e.target.files) || []);
    e.target.value = '';
    if (!files.length) return;
    setBusy(true);
    setMsg({ type: '', text: 'Membaca PDF…' });
    const newRows = [];
    const newSrcs = [];
    const notes = [];
    for (const f of files) {
      try {
        const texts = await pageTexts(f);
        const si = srcs.length + newSrcs.length;
        newSrcs.push({ file: f, url: URL.createObjectURL(f) });
        // halaman tanpa teks (hasil scan) dibaca dengan OCR
        const scanPages = texts.map((t, i) => (t.replace(/\s+/g, '').length < 40 ? i + 1 : 0)).filter(Boolean).slice(0, 60);
        let ocr = {};
        let ocrFail = false;
        if (scanPages.length) {
          try {
            ocr = await ocrPages(f, scanPages, (k, n) => setMsg({ type: '', text: `OCR ${f.name}: halaman ${k} dari ${n}… (sekitar 5–10 detik per halaman, mohon tunggu)` }), (t) => !!parseCertText(t));
          } catch {
            ocrFail = true;
          }
        }
        let made = 0;
        let skipped = 0;
        texts.forEach((t0, i) => {
          const page = i + 1;
          const isScan = scanPages.includes(page);
          const text = isScan ? ocr[page] || '' : t0;
          const r = parseCertText(text);
          if (r) {
            const odd = r.tanggal_uji && r.berlaku_sampai && (r.berlaku_sampai <= r.tanggal_uji || r.berlaku_sampai > `${+r.tanggal_uji.slice(0, 4) + 3}${r.tanggal_uji.slice(4)}`);
            newRows.push({ ...blank(), ...r, catatan: `${isScan ? `OCR ${f.name} hal. ${page}, periksa ulang` : `PDF ${f.name} hal. ${page}`}${odd ? '. Tanggal uji dan berlaku sampai janggal, cek PDF' : ''}`, _src: si, _page: page });
            made += 1;
          } else if (isScan && (text.replace(/\s+/g, '').length < 80 || /surat\s+keterangan|sertifikat|berlaku|data\s+teknis/i.test(text)) && newRows.filter((x) => x._src === si).length < 40) {
            newRows.push({ ...blank(), jenis_pemeriksaan: '', catatan: `Halaman scan ${f.name} hal. ${page} belum terbaca, isi manual`, _src: si, _page: page });
          } else if (isScan) skipped += 1;
        });
        if (!made && !newRows.some((x) => x._src === si)) newRows.push({ ...blank(), jenis_pemeriksaan: '', catatan: `PDF ${f.name}`, _src: si, _page: 1 });
        if (ocrFail) notes.push(`${f.name}: OCR tidak dapat dimuat (butuh koneksi internet). Halaman scan jadi baris kosong, isi manual dengan tombol "PDF".`);
        else if (scanPages.length) notes.push(`${f.name}: ${made} sertifikat terisi otomatis${scanPages.length ? ' (OCR)' : ''}${skipped ? `, ${skipped} halaman bukan sertifikat dilewati` : ''}. Periksa kode unit, nomor surat, dan tanggal karena hasil OCR bisa keliru.`);
        else if (made) notes.push(`${f.name}: ${made} sertifikat terbaca otomatis. Periksa hasilnya.`);
        else notes.push(`${f.name}: isi sertifikat tidak terbaca otomatis. Isi manual dengan melihat PDF.`);
        if (f.size > MAX_PDF) notes.push(`${f.name} lebih dari 25 MB, datanya tersimpan tanpa lampiran PDF.`);
      } catch {
        notes.push(`${f.name}: gagal dibaca.`);
      }
    }
    setSrcs((s) => [...s, ...newSrcs]);
    setRows((rs) => {
      const keep = rs.length === 1 && !rs[0].jenis_alat && !rs[0].kode_unit && !rs[0].berlaku_sampai ? [] : rs;
      return [...keep, ...newRows].slice(0, 300);
    });
    setMsg({ type: 'ok', text: notes.join(' ') || 'Tidak ada baris dari PDF.' });
    setBusy(false);
  }

  async function save() {
    setBusy(true);
    setMsg({ type: '', text: '' });
    try {
      // 1) unggah PDF yang dipakai baris (satu kali per file), 2) simpan baris dengan id file
      const ids = {};
      const used = [...new Set(rows.map((r) => r._src).filter((x) => x !== undefined && x !== null))];
      for (const si of used) {
        const s = srcs[si];
        if (!s || s.file.size > MAX_PDF) continue;
        setMsg({ type: '', text: `Mengunggah ${s.file.name}…` });
        const up = await uploadPdf(s.file);
        if (up.locked) { router.refresh(); return; }
        ids[si] = up.id;
      }
      const payload = rows.map((r) => {
        const { _src, _page, ...rest } = r;
        return { ...rest, file_id: _src !== undefined && ids[_src] ? ids[_src] : undefined, file_page: _page };
      });
      const res = await fetch('/api/admin/uji-riksa', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rows: payload }) });
      const data = await res.json().catch(() => ({}));
      if (res.status === 423) {
        router.refresh();
        return;
      }
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan.');
      setMsg({ type: 'ok', text: `${data.saved} sertifikat tersimpan (${data.linked} terhubung ke aset berdasarkan kode unit).` });
      setTimeout(() => router.push('/admin/uji-riksa'), 900);
    } catch (e) {
      setMsg({ type: 'err', text: e.message });
    }
    setBusy(false);
  }

  return (
    <div className="uji-ed">
      <div className="row uji-bar noprint">
        <button type="button" className="btn" onClick={() => setRows((r) => [...r, blank()])}>+ Tambah baris</button>
        <button type="button" className="btn" onClick={() => setRows((rs) => { const k = rs.filter((r) => r.jenis_alat || r.kode_unit || r.berlaku_sampai || r.no_seri); return k.length ? k : [blank()]; })}>Hapus baris kosong</button>
        <button type="button" className="btn" onClick={() => fileRef.current && fileRef.current.click()}>Impor Excel</button>
        <button type="button" className="btn" disabled={busy} onClick={() => pdfRef.current && pdfRef.current.click()}>Upload PDF</button>
        <input ref={pdfRef} type="file" accept="application/pdf,.pdf" multiple hidden onChange={onPdf} />
        <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" hidden onChange={onFile} />
        <a className="btn" href="/api/admin/export?type=ujiriksa-template">Template Excel</a>
        <button type="button" className="btn" onClick={() => { setRows(SAMPLE.map((s) => ({ ...s }))); setMsg({ type: 'ok', text: `${SAMPLE.length} draf dari dokumen terlampir dimuat. Periksa semua isian sebelum disimpan, terutama nomor surat dan kode unit.` }); }}>Muat draf dari dokumen terlampir</button>
        <Link className="btn" href="/admin/uji-riksa">Batal</Link>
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
              <th className="no">No</th>
              {COLS.map(([k, l]) => <th key={k}>{l}</th>)}
              <th>Jenis pemeriksaan</th>
              <th>Tanggal uji</th>
              <th>Berlaku sampai</th>
              <th>Penerbit / PJK3</th>
              <th>Catatan</th>
              <th>Status</th>
              <th>PDF</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {view.map(({ r, err, st }, i) => (
              <tr key={i} className={err.length ? 'uji-bad' : ''}>
                <td className="no">{i + 1}</td>
                {COLS.map(([k, , w]) => (
                  <td key={k}><input style={{ minWidth: w }} value={r[k]} onChange={set(i, k)} aria-label={`${k} baris ${i + 1}`} list={k === 'kode_unit' ? 'uji-codes' : undefined} /></td>
                ))}
                <td>
                  <select value={r.jenis_pemeriksaan} onChange={set(i, 'jenis_pemeriksaan')} aria-label={`jenis pemeriksaan baris ${i + 1}`}>
                    {!JENIS_PEMERIKSAAN.includes(r.jenis_pemeriksaan) && <option value={r.jenis_pemeriksaan}>{r.jenis_pemeriksaan || '(pilih)'}</option>}
                    {JENIS_PEMERIKSAAN.map((j) => <option key={j} value={j}>{j}</option>)}
                  </select>
                </td>
                <td><input type="date" value={r.tanggal_uji} onChange={set(i, 'tanggal_uji')} aria-label={`tanggal uji baris ${i + 1}`} /></td>
                <td><input type="date" value={r.berlaku_sampai} onChange={set(i, 'berlaku_sampai')} aria-label={`berlaku sampai baris ${i + 1}`} /></td>
                <td><input style={{ minWidth: 190 }} value={r.penerbit} onChange={set(i, 'penerbit')} aria-label={`penerbit baris ${i + 1}`} /></td>
                <td><input style={{ minWidth: 170 }} value={r.catatan} onChange={set(i, 'catatan')} aria-label={`catatan baris ${i + 1}`} /></td>
                <td className="uji-st">
                  {err.length ? <span className="pill st-err" title={err.join('. ')}>{err[0]}</span> : (
                    <>
                      <span className={`pill st-${st.key}`}>{st.label}</span>
                      <small>{sisaText(st.days)}</small>
                      {r.kode_unit && !known.has(r.kode_unit.toUpperCase()) && <small className="muted">Kode unit belum ada di Mapping</small>}
                    </>
                  )}
                </td>
                <td>{r._src !== undefined && srcs[r._src] ? <button type="button" className="btn sm" onClick={() => setViewer({ url: srcs[r._src].url, page: r._page || 1, name: srcs[r._src].file.name })}>Lihat</button> : <span className="muted">–</span>}</td>
                <td><button type="button" className="btn sm" onClick={() => del(i)} aria-label={`Hapus baris ${i + 1}`}>×</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {viewer && (
        <div className="pv-back" role="dialog" aria-modal="true" aria-label="PDF sertifikat" onClick={(e) => e.target === e.currentTarget && setViewer(null)}>
          <div className="pv-modal">
            <div className="pv-head"><b>{viewer.name} · halaman {viewer.page}</b><button type="button" className="btn sm" onClick={() => setViewer(null)}>Tutup</button></div>
            <iframe title="PDF" src={`${viewer.url}#page=${viewer.page}&view=FitH`} style={{ flex: 1, border: 0, width: '100%' }} />
          </div>
        </div>
      )}
      <datalist id="uji-codes">{knownCodes.slice(0, 2000).map((c) => <option key={c} value={c} />)}</datalist>

      <div className="row noprint" style={{ marginTop: 12 }}>
        <button type="button" className="btn primary" disabled={busy || nErr > 0 || !rows.length} onClick={save}>{busy ? 'Menyimpan…' : `Simpan ${rows.length} sertifikat`}</button>
        <span className="muted small">PDF yang berisi teks dibaca otomatis; PDF scan diisi manual sambil melihat PDF. Data baru belum tersimpan sebelum tombol ini ditekan. Baris dengan unit dan tanggal berlaku yang sama diperbarui, tidak digandakan.</span>
      </div>
    </div>
  );
}
