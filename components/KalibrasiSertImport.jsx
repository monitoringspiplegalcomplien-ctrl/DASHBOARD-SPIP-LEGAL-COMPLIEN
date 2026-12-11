'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { readKalFile } from '@/lib/kalClient';
import { cocokAlat, samaSeri, tebakJenis } from '@/lib/kalParse';
import { KAL_BY_KEY, KAL_JENIS, KAL_PILL, addMonths, kalStatus, sisaText } from '@/lib/kalibrasiShared';

const MAX = 4 * 1024 * 1024;

// Update kalibrasi dari file sertifikat: baca tanggal kalibrasi dan tanggal kadaluarsa (PDF teks atau scan/OCR), cocokkan ke alat, simpan.
export default function KalibrasiSertImport({ alat }) {
  const router = useRouter();
  const ref = useRef(null);
  const [rows, setRows] = useState([]);
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  const set = (i, k) => (e) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: e.target.value } : r)));
  const pilihAlat = (i) => (e) => {
    const id = e.target.value;
    const a = alat.find((x) => String(x.id) === id);
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, alat_id: id, kode: a ? a.kode : r.kode, jenis: a ? a.jenis_key : r.jenis, merk: a ? a.merk || r.merk : r.merk, no_seri: a ? a.no_seri || r.no_seri : r.no_seri } : r)));
  };

  async function onFiles(e) {
    const list = Array.from(e.target.files || []);
    e.target.value = '';
    if (!list.length) return;
    setBusy(true);
    setMsg({ type: '', text: '' });
    const got = [];
    const fs = [];
    for (const f of list) {
      if (f.size > MAX) { got.push({ _err: `${f.name}: lebih dari 4 MB, lewati.` }); continue; }
      try {
        setMsg({ type: '', text: `Membaca ${f.name}… (OCR sekitar 10–20 detik per file)` });
        const { text, parsed: p } = await readKalFile(f, (t) => setMsg({ type: '', text: `${f.name}: ${t}` }));
        const hit = cocokAlat(p, alat, f.name, text);
        const jenis = hit ? hit.jenis_key : tebakJenis(p.nama_alat, p.tgl, p.berlaku);
        let berlaku = p.berlaku; const cat = [...p.catatan];
        if (!berlaku && p.tgl && KAL_BY_KEY[jenis]) { berlaku = addMonths(p.tgl, KAL_BY_KEY[jenis].bulan); cat.push(`berlaku sampai dihitung dari interval ${KAL_BY_KEY[jenis].bulan} bulan`); }
        got.push({
          _file: fs.length, alat_id: hit ? String(hit.id) : '', kode: hit ? hit.kode : p.kode, jenis, merk: p.merk, no_seri: p.no_seri, nama: p.nama_alat,
          tgl: p.tgl, berlaku, lembaga: p.lembaga, no_sertifikat: p.no_sertifikat, catatan: ['Hasil baca otomatis, periksa ulang', ...cat].join('. '),
        });
        fs.push(f);
      } catch (err) {
        const why = String((err && err.message) || err || '');
        got.push({ _err: /ocr-load/.test(why) ? `${f.name}: OCR butuh koneksi internet dan gagal dimuat.` : `${f.name}: gagal dibaca (${why.slice(0, 80)}).` });
      }
    }
    // Sertifikat yang berbeda tetapi nomor serinya sama (mis. sertifikat laboratorium dan deklarasi pabrikan) dihubungkan ke alat yang sama.
    const ok = got.filter((r) => !r._err);
    ok.forEach((r, i) => {
      if (r.alat_id) return;
      const sib = ok.slice(0, i).find((x) => x.no_seri && samaSeri(x.no_seri, r.no_seri) && x.kode);
      const sib2 = !sib && !r.kode ? ok.find((x, j) => j !== i && x.no_seri && samaSeri(x.no_seri, r.no_seri) && x.kode) : null;
      const s = sib || sib2;
      if (s) { r.alat_id = s.alat_id; if (!r.kode) r.kode = s.kode; if (!r.jenis) r.jenis = s.jenis; if (s.no_seri && r.no_seri.length < s.no_seri.length) r.no_seri = s.no_seri; }
    });
    const base = files.length;
    setFiles((x) => [...x, ...fs]);
    setRows((rs) => [...rs, ...ok.map((r) => ({ ...r, _file: base + r._file }))]);
    const errs = got.filter((r) => r._err).map((r) => r._err);
    setMsg({ type: ok.length ? 'ok' : 'err', text: `${ok.length} sertifikat terbaca. Periksa kode alat, jenis, tanggal, dan nomor sertifikat sebelum menyimpan.${errs.length ? ` ${errs.join(' ')}` : ''}` });
    setBusy(false);
  }

  async function save() {
    setBusy(true);
    setMsg({ type: '', text: '' });
    try {
      const ids = {};
      for (const r of rows) {
        if (ids[r._file] !== undefined) continue;
        const f = files[r._file];
        setMsg({ type: '', text: `Mengunggah ${f.name}…` });
        const up = await fetch('/api/admin/kalibrasi/file', { method: 'POST', headers: { 'x-filename': encodeURIComponent(f.name) }, body: f });
        const d = await up.json().catch(() => ({}));
        if (up.status === 423) { router.refresh(); return; }
        ids[r._file] = up.ok ? d.id : null;
      }
      const res = await fetch('/api/admin/kalibrasi', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ act: 'impor', rows: rows.map((r) => ({ alat_id: r.alat_id || undefined, kode: r.kode, jenis: r.jenis, merk: r.merk, no_seri: r.no_seri, tgl: r.tgl, berlaku: r.berlaku, lembaga: r.lembaga, no_sertifikat: r.no_sertifikat, catatan: r.catatan, file_id: ids[r._file] })) }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.status === 423) { router.refresh(); return; }
      if (!res.ok) throw new Error(d.error || 'Gagal menyimpan.');
      setMsg({ type: 'ok', text: `${d.saved} kalibrasi tersimpan${d.created ? `, ${d.created} alat baru dibuat` : ''}${d.skipped ? `, ${d.skipped} sudah ada (dilewati)` : ''}.` });
      setRows([]); setFiles([]);
      router.refresh();
    } catch (e) {
      setMsg({ type: 'err', text: e.message });
    }
    setBusy(false);
  }

  return (
    <div>
      <input ref={ref} type="file" multiple hidden accept="application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png" onChange={onFiles} />
      <div className="row">
        <button type="button" className="btn primary" disabled={busy} onClick={() => ref.current && ref.current.click()}>Upload sertifikat kalibrasi (PDF / foto)</button>
        {rows.length > 0 && <button type="button" className="btn primary" disabled={busy} onClick={save}>{busy ? 'Memproses…' : `Simpan ${rows.length} kalibrasi`}</button>}
        {rows.length > 0 && <button type="button" className="btn" disabled={busy} onClick={() => { setRows([]); setFiles([]); setMsg({ type: '', text: '' }); }}>Batal</button>}
      </div>
      {msg.text && <p className={msg.type === 'err' ? 'ckx-msg err' : 'muted small'} role={msg.type === 'err' ? 'alert' : undefined}>{msg.text}</p>}
      {rows.length > 0 && (
        <div className="tscroll" style={{ marginTop: 8 }}>
          <table>
            <thead><tr><th className="l">File</th><th className="l">Alat terdaftar</th><th className="l">Kode alat</th><th className="l">Jenis</th><th className="l">Tgl kalibrasi</th><th className="l">Berlaku sampai</th><th className="l">Lembaga</th><th className="l">No. sertifikat</th><th>Status</th><th /></tr></thead>
            <tbody>
              {rows.map((r, i) => {
                const st = kalStatus(r.berlaku);
                return (
                  <tr key={i}>
                    <td className="l small">{files[r._file] && files[r._file].name}<br /><span className="muted">{r.nama}{r.no_seri ? ` · SN ${r.no_seri}` : ''}</span></td>
                    <td className="l">
                      <select value={r.alat_id} onChange={pilihAlat(i)} aria-label={`alat baris ${i + 1}`}>
                        <option value="">Alat baru</option>
                        {alat.map((a) => <option key={a.id} value={a.id}>{a.kode}</option>)}
                      </select>
                    </td>
                    <td className="l"><input style={{ minWidth: 90 }} value={r.kode} onChange={set(i, 'kode')} disabled={!!r.alat_id} aria-label={`kode baris ${i + 1}`} /></td>
                    <td className="l">
                      <select value={r.jenis} onChange={set(i, 'jenis')} disabled={!!r.alat_id} aria-label={`jenis baris ${i + 1}`}>
                        <option value="">Pilih jenis</option>
                        {KAL_JENIS.map((j) => <option key={j.key} value={j.key}>{j.name}</option>)}
                      </select>
                    </td>
                    <td className="l"><input type="date" value={r.tgl} onChange={set(i, 'tgl')} aria-label={`tgl kalibrasi baris ${i + 1}`} /></td>
                    <td className="l"><input type="date" value={r.berlaku} onChange={set(i, 'berlaku')} aria-label={`berlaku sampai baris ${i + 1}`} /></td>
                    <td className="l"><input style={{ minWidth: 110 }} value={r.lembaga} onChange={set(i, 'lembaga')} aria-label={`lembaga baris ${i + 1}`} /></td>
                    <td className="l"><input style={{ minWidth: 140 }} value={r.no_sertifikat} onChange={set(i, 'no_sertifikat')} aria-label={`no sertifikat baris ${i + 1}`} /></td>
                    <td><span className={`pill ${KAL_PILL[st.key]}`}>{st.label}</span>{r.berlaku ? <><br /><span className="muted small">{sisaText(st.days)}</span></> : null}</td>
                    <td><button type="button" className="btn sm" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))} aria-label={`Hapus baris ${i + 1}`}>×</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
