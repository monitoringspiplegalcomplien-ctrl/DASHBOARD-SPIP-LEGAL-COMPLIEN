'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import * as XLSX from 'xlsx';

const norm = (h) => String(h ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const nm = (x) => String(x || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const HEADS = {
  n: ['itemspip', 'item', 'namachecklist', 'checklist', 'namaitem', 'jenisaset'],
  ref: ['dasarregulasiacuan', 'dasarregulasi', 'acuan', 'regulasi', 'dasar'],
  q: ['poinpemeriksaan', 'poin', 'pemeriksaan', 'itempemeriksaan', 'pertanyaan'],
  kw: ['katakunci', 'katakuncijenisaset', 'keyword', 'kunci'],
};
const mapHeader = (h) => { const n = norm(h); if (!n) return null; for (const f of Object.keys(HEADS)) if (HEADS[f].includes(n)) return f; return null; };

// Mengelompokkan baris menjadi checklist: nama hanya di baris pertama tiap checklist.
function parseBook(wb) {
  for (const sn of wb.SheetNames) {
    const aoa = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: true, defval: '' });
    const hi = aoa.slice(0, 15).findIndex((r) => { const m = r.map(mapHeader); return m.includes('n') && m.includes('q'); });
    if (hi < 0) continue;
    const map = aoa[hi].map(mapHeader);
    const items = [];
    let cur = null;
    aoa.slice(hi + 1).forEach((r) => {
      const o = { n: '', ref: '', q: '', kw: '' };
      map.forEach((f, i) => { if (f) o[f] = String(r[i] ?? '').trim(); });
      if (!o.n && !o.q) return;
      if (o.n) { cur = { n: o.n.replace(/^Contoh:\s*/i, ''), ref: o.ref, kw: o.kw, q: [] }; items.push(cur); }
      else if (cur) { if (o.ref && !cur.ref) cur.ref = o.ref; if (o.kw && !cur.kw) cur.kw = o.kw; }
      if (cur && o.q) cur.q.push(o.q);
    });
    if (items.length) return items;
  }
  return [];
}

// Impor daftar checklist dari Excel (format sama dengan unduhan "Daftar checklist"), dengan pratinjau sebelum disimpan.
export default function ChecklistImport({ existing = [] }) {
  const router = useRouter();
  const ref = useRef(null);
  const [items, setItems] = useState([]);
  const [mode, setMode] = useState('update');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [pw, setPw] = useState('');
  const [ask, setAsk] = useState(false);
  const known = new Map(existing.map((e) => [nm(e.n), e]));

  async function onFile(e) {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const got = parseBook(XLSX.read(await f.arrayBuffer(), { type: 'array' }));
      if (!got.length) return setMsg({ type: 'err', text: 'Kolom "Item SPIP" dan "Poin pemeriksaan" tidak ditemukan. Pakai template atau unduhan Daftar checklist.' });
      setItems(got.slice(0, 100));
      setMsg({ type: 'ok', text: `${got.length} checklist dan ${got.reduce((a, b) => a + b.q.length, 0)} poin dibaca dari ${f.name}. Periksa pratinjau, lalu simpan.` });
    } catch {
      setMsg({ type: 'err', text: 'File tidak bisa dibaca. Pakai .xlsx atau .xls.' });
    }
  }

  const rowInfo = (it) => {
    const ex = known.get(nm(it.n));
    const errs = [];
    if (it.n.length < 3) errs.push('Nama terlalu pendek');
    if (!it.q.length) errs.push('Tanpa poin');
    if (it.q.length > 80) errs.push('Lebih dari 80 poin');
    if (new Set(it.q).size !== it.q.length) errs.push('Ada poin ganda (digabung)');
    return { ex, errs };
  };
  const setField = (i, k, v) => setItems((l) => l.map((x, j) => (j === i ? { ...x, [k]: v } : x)));

  async function save(unlockFirst) {
    setBusy(true);
    setMsg({ type: '', text: '' });
    try {
      if (unlockFirst) {
        const u = await fetch('/api/admin/unlock', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: pw }) });
        const ud = await u.json().catch(() => ({}));
        if (!u.ok) { setMsg({ type: 'err', text: ud.error || 'Kata sandi salah.' }); setBusy(false); return; }
        setAsk(false); setPw('');
      }
      const res = await fetch('/api/admin/checklist', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'import', mode, items }) });
      const d = await res.json().catch(() => ({}));
      if (res.status === 423) { setAsk(true); setBusy(false); return; }
      if (!res.ok) throw new Error(d.error || 'Gagal menyimpan.');
      setMsg({ type: 'ok', text: `${d.added} checklist baru, ${d.updated} diperbarui${d.skipped ? `, ${d.skipped} dilewati` : ''}.${d.errors && d.errors.length ? ` Tidak diimpor: ${d.errors.join(' ')}` : ''}` });
      setItems([]);
      router.refresh();
    } catch (e) {
      setMsg({ type: 'err', text: e.message });
    }
    setBusy(false);
  }

  const bad = items.some((it) => rowInfo(it).errs.some((e) => e !== 'Ada poin ganda (digabung)'));
  return (
    <div>
      <div className="row">
        <button type="button" className="btn primary" disabled={busy} onClick={() => ref.current && ref.current.click()}>Pilih file Excel</button>
        <input ref={ref} type="file" accept=".xlsx,.xls,.csv" hidden onChange={onFile} />
        <a className="btn" href="/api/admin/export?type=checklist-template">Template impor checklist</a>
        <a className="btn" href="/api/admin/export?type=checklists">Unduh daftar saat ini</a>
      </div>
      {msg.text && <p className={msg.type === 'ok' ? 'uji-ok' : 'ck-err'} role="status">{msg.text}</p>}
      {items.length > 0 && (
        <>
          <div className="tscroll" style={{ marginTop: 10 }}>
            <table className="gt-fit">
              <thead><tr><th className="no">No</th><th className="l">Item SPIP</th><th className="l">Dasar regulasi / acuan</th><th className="l">Kata kunci jenis aset</th><th>Poin</th><th>Tindakan</th></tr></thead>
              <tbody>
                {items.map((it, i) => {
                  const { ex, errs } = rowInfo(it);
                  return (
                    <tr key={i} className={errs.some((e) => !/ganda/.test(e)) ? 'uji-bad' : ''}>
                      <td className="no">{i + 1}</td>
                      <td className="l"><input value={it.n} onChange={(e) => setField(i, 'n', e.target.value)} style={{ minWidth: 200 }} aria-label={`nama checklist ${i + 1}`} /></td>
                      <td className="l"><input value={it.ref} onChange={(e) => setField(i, 'ref', e.target.value)} style={{ minWidth: 220 }} aria-label={`acuan ${i + 1}`} /></td>
                      <td className="l"><input value={it.kw} onChange={(e) => setField(i, 'kw', e.target.value)} placeholder={ex ? '(tetap)' : 'otomatis dari nama'} style={{ minWidth: 160 }} aria-label={`kata kunci ${i + 1}`} /></td>
                      <td>{it.q.length}</td>
                      <td>{errs.length ? <span className="pill st-err">{errs[0]}</span> : ex ? <span className="pill st-soon">{mode === 'skip' ? 'Dilewati (sudah ada)' : 'Perbarui poin'}</span> : <span className="pill st-ok">Baru</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="row" style={{ marginTop: 10 }}>
            <label className="field" style={{ minWidth: 260 }}><span>Bila nama sudah ada</span>
              <select value={mode} onChange={(e) => setMode(e.target.value)}>
                <option value="update">Perbarui poinnya dengan isi file</option>
                <option value="skip">Lewati, jangan ubah</option>
              </select>
            </label>
            {ask && (
              <>
                <label className="field"><span>Kata sandi</span><input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus /></label>
                <button type="button" className="btn" disabled={busy || !pw} onClick={() => save(true)}>Buka kunci dan simpan</button>
              </>
            )}
            <button type="button" className="btn primary" disabled={busy || bad || ask} onClick={() => save(false)}>{busy ? 'Menyimpan…' : `Simpan ${items.length} checklist`}</button>
            <button type="button" className="btn" onClick={() => { setItems([]); setMsg({ type: '', text: '' }); }}>Batal</button>
          </div>
          <p className="muted small">Perubahan memengaruhi checklist inspeksi berikutnya; riwayat inspeksi lama tetap membaca poin saat itu. Poin ganda dalam satu checklist digabung otomatis.</p>
        </>
      )}
    </div>
  );
}
