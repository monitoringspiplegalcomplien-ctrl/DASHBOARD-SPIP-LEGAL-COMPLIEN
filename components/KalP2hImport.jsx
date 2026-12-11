'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import * as XLSX from 'xlsx';
import { KAL_JENIS } from '@/lib/kalibrasiShared';
import { P2H_TEMPLATES } from '@/lib/p2hTemplates';
import { parseKalibrasi, parseP2h } from '@/lib/excelRows';
import { jakartaToday } from '@/lib/format';

const txt = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();
const fd = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '–');
const sheetsOf = (wb) => wb.SheetNames.map((name) => ({ name, aoa: XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: true, defval: '' }) }));

async function post(url, body) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const d = await res.json().catch(() => ({}));
  if (res.status === 423) throw new Error('Kunci sudah habis. Muat ulang halaman, buka kunci, lalu ulangi.');
  return { ok: res.ok, status: res.status, d };
}

function Msg({ msg, prog }) {
  return (
    <>
      {msg.text && <p className={msg.type === 'ok' ? 'uji-ok' : 'ck-err'} role="status">{msg.text}</p>}
      {prog && <p className="muted small" role="status">{prog}</p>}
    </>
  );
}

// Impor Excel alat kalibrasi dan riwayat kalibrasinya. Alat baru dibuat otomatis, riwayat yang sama (alat, tanggal, berlaku sampai) tidak digandakan.
export function KalibrasiExcelImport({ alat = [] }) {
  const router = useRouter();
  const ref = useRef(null);
  const [rows, setRows] = useState([]);
  const [fname, setFname] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [prog, setProg] = useState('');
  const today = jakartaToday();
  const known = new Set(alat.map((a) => String(a.kode).toLowerCase()));
  const idOf = new Map(alat.map((a) => [String(a.kode).toLowerCase(), Number(a.id)]));

  async function onFile(e) {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    setBusy(true); setMsg({ type: '', text: '' });
    try {
      const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' });
      const ev = parseKalibrasi(sheetsOf(wb), known, today);
      if (!ev.length) { setRows([]); setFname(''); setMsg({ type: 'err', text: 'Kolom "Kode alat" tidak ditemukan. Pakai template kalibrasi atau hasil unduhan Excel Kalibrasi.' }); setBusy(false); return; }
      setRows(ev); setFname(f.name);
      setMsg({ type: 'ok', text: `${ev.length} baris dibaca. Periksa pratinjau, lalu simpan.` });
    } catch {
      setMsg({ type: 'err', text: 'File tidak bisa dibaca. Pakai .xlsx atau .xls.' });
    }
    setBusy(false);
  }

  const cnt = (k) => rows.filter((r) => r.kind === k).length;
  const cal = rows.filter((r) => r.kind === 'cal');
  const alatBaru = rows.filter((r) => r.kind === 'alat');

  async function save() {
    setBusy(true); setMsg({ type: '', text: '' });
    let created = 0; let saved = 0; let skipped = 0;
    try {
      if (alatBaru.length) {
        setProg(`Menyimpan ${alatBaru.length} alat baru…`);
        const bulk = alatBaru.map((r) => [r.kode, r.jenis, r.merk, r.seri, r.lokasi].map((x) => String(x).replace(/[;|\t\r\n]/g, ' ')).join(';')).join('\n');
        const { ok, status, d } = await post('/api/admin/kalibrasi', { act: 'alat', bulk });
        if (ok) created += d.added || 0;
        else if (status !== 409) throw new Error(d.error || 'Gagal menyimpan alat.');
      }
      for (let i = 0; i < cal.length; i += 60) {
        setProg(`Menyimpan riwayat kalibrasi ${Math.min(i + 60, cal.length)} dari ${cal.length}…`);
        const batch = cal.slice(i, i + 60).map((r) => ({ alat_id: idOf.get(r.kode.toLowerCase()) || 0, kode: r.kode, jenis: r.jenis, merk: r.merk, no_seri: r.seri, lokasi: r.lokasi, tgl: r.tgl, berlaku: r.berlaku, lembaga: r.lembaga, no_sertifikat: r.noSert, catatan: r.catatan }));
        const { ok, d } = await post('/api/admin/kalibrasi', { act: 'impor', rows: batch });
        if (!ok) throw new Error(d.error || 'Gagal menyimpan riwayat.');
        created += d.created || 0; saved += d.saved || 0; skipped += d.skipped || 0;
      }
      setProg('');
      setMsg({ type: 'ok', text: `Tersimpan: ${created} alat baru, ${saved} riwayat kalibrasi${skipped ? `, ${skipped} riwayat sudah ada dan dilewati` : ''}.` });
      setRows([]); setFname('');
      router.refresh();
    } catch (e) {
      setProg('');
      setMsg({ type: 'err', text: e.message });
    }
    setBusy(false);
  }

  const canSave = !busy && (cal.length > 0 || alatBaru.length > 0);
  return (
    <div>
      <div className="row">
        <button type="button" className="btn primary" disabled={busy} onClick={() => ref.current && ref.current.click()}>Pilih file Excel</button>
        <input ref={ref} type="file" accept=".xlsx,.xls" hidden onChange={onFile} />
        <a className="btn" href="/api/admin/export?type=kalibrasi-template">Template kalibrasi</a>
        <a className="btn" href="/api/admin/export?type=kalibrasi">Unduh data saat ini</a>
        {fname && <span className="muted small">{fname}</span>}
      </div>
      <Msg msg={msg} prog={prog} />
      {rows.length > 0 && (
        <>
          <div className="uji-sum">
            <b>{rows.length} baris</b>
            <span className="pill st-ok">Riwayat kalibrasi {cnt('cal')}</span>
            <span className="pill st-soon">Alat baru {cnt('alat')}</span>
            <span className="pill">Dilewati {cnt('dup')}</span>
            {cnt('err') > 0 && <span className="pill st-exp">Perlu diperbaiki {cnt('err')}</span>}
          </div>
          <div className="tscroll">
            <table className="gt-fit">
              <thead><tr><th>Baris</th><th className="l">Kode alat</th><th className="l">Jenis</th><th className="l">Merk / seri</th><th>Tgl kalibrasi</th><th>Berlaku sampai</th><th className="l">Lembaga / No. sertifikat</th><th className="l">Hasil</th></tr></thead>
              <tbody>
                {rows.slice(0, 40).map((r, i) => (
                  <tr key={i} className={r.kind === 'err' ? 'bad' : ''}>
                    <td>{r.n}</td><td className="l"><b>{r.kode || '–'}</b></td>
                    <td className="l">{r.jenis ? (KAL_JENIS.find((j) => j.key === r.jenis) || {}).name : r.jenisTxt || '–'}</td>
                    <td className="l">{[r.merk, r.seri].filter(Boolean).join(' · ') || '–'}</td>
                    <td>{fd(r.tgl)}</td><td>{fd(r.berlaku)}</td>
                    <td className="l">{[r.lembaga, r.noSert].filter(Boolean).join(' · ') || '–'}</td>
                    <td className="l">{r.kind === 'err' ? <span className="ck-err">{r.why}</span> : r.why}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > 40 && <p className="muted small">Menampilkan 40 dari {rows.length} baris. Semua baris yang valid ikut disimpan.</p>}
          {cnt('err') > 0 && <p className="muted small">Baris yang perlu diperbaiki tidak ikut disimpan. Perbaiki di Excel lalu impor ulang; baris yang sudah tersimpan tidak digandakan.</p>}
          <div className="row">
            <button type="button" className="btn primary" disabled={!canSave} onClick={save}>Simpan {cal.length + alatBaru.length} baris</button>
            <button type="button" className="btn" disabled={busy} onClick={() => { setRows([]); setFname(''); setMsg({ type: '', text: '' }); }}>Batal</button>
          </div>
        </>
      )}
    </div>
  );
}

// Impor Excel daftar unit P2H (kode, jenis alat, lokasi). Unit yang kodenya sudah aktif dilewati.
export function P2hExcelImport({ kodes = [] }) {
  const router = useRouter();
  const ref = useRef(null);
  const [rows, setRows] = useState([]);
  const [fname, setFname] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [prog, setProg] = useState('');
  const known = new Set(kodes.map((k) => String(k).toLowerCase()));

  async function onFile(e) {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    setBusy(true); setMsg({ type: '', text: '' });
    try {
      const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' });
      const ev = parseP2h(sheetsOf(wb), known);
      if (!ev.length) { setRows([]); setFname(''); setMsg({ type: 'err', text: 'Kolom "Kode unit" dan "Jenis alat" tidak ditemukan. Pakai template P2H atau hasil unduhan Excel P2H.' }); setBusy(false); return; }
      setRows(ev); setFname(f.name);
      setMsg({ type: 'ok', text: `${ev.length} baris dibaca. Periksa pratinjau, lalu simpan.` });
    } catch {
      setMsg({ type: 'err', text: 'File tidak bisa dibaca. Pakai .xlsx atau .xls.' });
    }
    setBusy(false);
  }

  const baru = rows.filter((r) => r.kind === 'new');
  const cnt = (k) => rows.filter((r) => r.kind === k).length;

  async function save() {
    setBusy(true); setMsg({ type: '', text: '' });
    let added = 0;
    try {
      for (let i = 0; i < baru.length; i += 250) {
        setProg(`Menyimpan ${Math.min(i + 250, baru.length)} dari ${baru.length} unit…`);
        const bulk = baru.slice(i, i + 250).map((r) => [r.kode, r.tpl, r.lokasi, r.ket].map((x) => String(x).replace(/[;|\t\r\n]/g, ' ')).join(';')).join('\n');
        const { ok, status, d } = await post('/api/admin/p2h-unit', { bulk });
        if (ok) added += d.added || 0;
        else if (status !== 409) throw new Error(d.error || 'Gagal menyimpan.');
      }
      setProg('');
      setMsg({ type: 'ok', text: `${added} unit P2H tersimpan. QR tiap unit ada di halaman Unit dan QR P2H.` });
      setRows([]); setFname('');
      router.refresh();
    } catch (e) {
      setProg('');
      setMsg({ type: 'err', text: e.message });
    }
    setBusy(false);
  }

  return (
    <div>
      <div className="row">
        <button type="button" className="btn primary" disabled={busy} onClick={() => ref.current && ref.current.click()}>Pilih file Excel</button>
        <input ref={ref} type="file" accept=".xlsx,.xls" hidden onChange={onFile} />
        <a className="btn" href="/api/admin/export?type=p2h-template">Template unit P2H</a>
        {fname && <span className="muted small">{fname}</span>}
      </div>
      <Msg msg={msg} prog={prog} />
      {rows.length > 0 && (
        <>
          <div className="uji-sum">
            <b>{rows.length} baris</b>
            <span className="pill st-ok">Unit baru {cnt('new')}</span>
            <span className="pill">Dilewati {cnt('dup')}</span>
            {cnt('err') > 0 && <span className="pill st-exp">Perlu diperbaiki {cnt('err')}</span>}
          </div>
          <div className="tscroll">
            <table className="gt-fit">
              <thead><tr><th>Baris</th><th className="l">Kode unit</th><th className="l">Jenis alat</th><th className="l">Lokasi</th><th className="l">Hasil</th></tr></thead>
              <tbody>
                {rows.slice(0, 40).map((r, i) => (
                  <tr key={i} className={r.kind === 'err' ? 'bad' : ''}>
                    <td>{r.n}</td><td className="l"><b>{r.kode || '–'}</b></td><td className="l">{r.tplName || r.jenisTxt || '–'}</td><td className="l">{r.lokasi || '–'}</td>
                    <td className="l">{r.kind === 'err' ? <span className="ck-err">{r.why}</span> : r.why}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > 40 && <p className="muted small">Menampilkan 40 dari {rows.length} baris. Semua baris valid ikut disimpan.</p>}
          {cnt('err') > 0 && <p className="muted small">Baris yang perlu diperbaiki tidak ikut disimpan.</p>}
          <div className="row">
            <button type="button" className="btn primary" disabled={busy || !baru.length} onClick={save}>Simpan {baru.length} unit</button>
            <button type="button" className="btn" disabled={busy} onClick={() => { setRows([]); setFname(''); setMsg({ type: '', text: '' }); }}>Batal</button>
          </div>
        </>
      )}
      <details style={{ marginTop: 8 }}>
        <summary className="muted small">Jenis alat yang dikenal ({P2H_TEMPLATES.length})</summary>
        <p className="muted small">{P2H_TEMPLATES.map((t) => t.name).join(', ')}</p>
      </details>
    </div>
  );
}
