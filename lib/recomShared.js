// Commissioning / Re-commissioning unit: fungsi murni (browser dan server).
import { isDate } from './format';
import { statusOf, sisaText, clean } from './ujiShared';
import { addMonths } from './kalibrasiShared';

export { sisaText, clean, addMonths };
export const MASA_DEFAULT = 6; // bulan; re-commissioning dilakukan per semester
export const RECOM_TIPE = [
  { key: 'recommissioning', name: 'Re-commissioning' },
  { key: 'commissioning', name: 'Commissioning' },
];
export const tipeName = (k) => (RECOM_TIPE.find((t) => t.key === k) || { name: k }).name;
export const RECOM_STATUS = ['Belum Recom', 'Sudah Recom', 'SCRAP', 'MUTASI', 'STANDBY', 'BREAKDOWN'];

export function normStatus(v) {
  const s = String(v || '').toLowerCase().replace(/[^a-z]/g, '');
  if (!s) return '';
  if (s.startsWith('sudah')) return 'Sudah Recom';
  if (s.startsWith('belum')) return 'Belum Recom';
  if (s.startsWith('scrap')) return 'SCRAP';
  if (s.startsWith('mutasi')) return 'MUTASI';
  if (s.startsWith('standby') || s.startsWith('stand')) return 'STANDBY';
  if (s.startsWith('break')) return 'BREAKDOWN';
  return '';
}

// Dasar masa berlaku: tanggal lulus, bila belum ada pakai tanggal recom. Hanya untuk status "Sudah Recom".
export function hitungBerlaku(status, tglRecom, tglLulus, bulan = MASA_DEFAULT) {
  if (status !== 'Sudah Recom') return '';
  const base = isDate(tglLulus) ? tglLulus : isDate(tglRecom) ? tglRecom : '';
  return base ? addMonths(base, bulan) : '';
}

export const RECOM_PILL = { ok: 'st-ok', soon: 'st-soon', exp: 'st-exp', belum: 'st-exp', scrap: '', mutasi: '', standby: '', breakdown: 'st-soon' };
export function recomStatus(status, berlaku, today) {
  const s = normStatus(status) || 'Belum Recom';
  if (s === 'SCRAP') return { key: 'scrap', label: 'Scrap', days: null, layak: null };
  if (s === 'MUTASI') return { key: 'mutasi', label: 'Mutasi', days: null, layak: null };
  if (s === 'STANDBY') return { key: 'standby', label: 'Standby', days: null, layak: null };
  if (s === 'BREAKDOWN') return { key: 'breakdown', label: 'Breakdown', days: null, layak: false };
  if (s === 'Belum Recom' || !isDate(berlaku)) return { key: 'belum', label: 'Belum recom', days: null, layak: false };
  const st = statusOf(berlaku, today);
  return { key: st.key, label: st.key === 'ok' ? 'Berlaku' : st.key === 'soon' ? 'Segera habis' : 'Expired', days: st.days, layak: st.key !== 'exp' };
}

// ---- Impor dari Excel monitoring recommissioning (satu sheet per area) ----
const norm = (h) => String(h ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const HEAD = {
  kode: ['codenokpp', 'kodeunit', 'codeno', 'nounit', 'kode'],
  merk: ['merkmodel', 'merk', 'model', 'merktype'],
  perusahaan: ['perusahaan', 'company'],
  hm: ['kmhmunit', 'kmhm', 'hm', 'km'],
  tgl_recom: ['tanggalrecomissioning', 'tanggalrecommissioning', 'tanggalcommissioning', 'tanggalrecom'],
  deviasi: ['deviasi'],
  kb: ['kodebahaya'],
  pic: ['pic'],
  tgl_lulus: ['tanggallulusrecomissioning', 'tanggallulusrecommissioning', 'tanggallulus'],
  fu: ['statusfollowup', 'followup'],
  status: ['statusrecom', 'statusrecommissioning', 'status'],
  ket: ['keterangan'],
  drive: ['tanggaluploadedrive', 'tanggaluploade-drive', 'edrive'],
};
export function serialToIso(v) {
  if (v === '' || v == null) return '';
  const pad = (n) => String(n).padStart(2, '0');
  if (v instanceof Date) return `${v.getFullYear()}-${pad(v.getMonth() + 1)}-${pad(v.getDate())}`;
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
const numOrNull = (v) => { const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/[^\d.\-]/g, '')); return Number.isFinite(n) ? n : null; };

// sheets: [{name, rows: any[][]}] (hasil sheet_to_json header:1, raw:true). Sheet berawalan SUMMARY dilewati.
export function parseRecomSheets(sheets) {
  const units = [];
  const info = [];
  const seen = new Map();
  let dupes = 0;
  sheets.forEach(({ name, rows }) => {
    if (/^summary/i.test(name)) return;
    const hi = rows.slice(0, 15).findIndex((r) => r.map((c) => norm(c)).some((n) => HEAD.kode.includes(n)) && r.map((c) => norm(c)).some((n) => HEAD.deviasi.includes(n)));
    if (hi < 0) { info.push({ area: name, skipped: true, units: 0 }); return; }
    const col = {};
    rows[hi].forEach((c, i) => { const n = norm(c); Object.keys(HEAD).forEach((f) => { if (col[f] === undefined && HEAD[f].includes(n)) col[f] = i; }); });
    const get = (r, f) => (col[f] === undefined ? '' : r[col[f]] ?? '');
    let cur = null; let n = 0;
    rows.slice(hi + 1).forEach((r) => {
      const kode = clean(get(r, 'kode'), 40);
      if (/^(total|jumlah)$/i.test(kode)) { cur = null; return; }
      if (kode) {
        const statusRaw = clean(get(r, 'status'), 30);
        const tgl_recom = serialToIso(get(r, 'tgl_recom'));
        const tgl_lulus = serialToIso(get(r, 'tgl_lulus'));
        let status = normStatus(statusRaw);
        if (!status) status = tgl_recom ? 'Sudah Recom' : 'Belum Recom';
        cur = {
          area: clean(name, 80), kode: kode.toUpperCase().replace(/\s+/g, ' '), merk: clean(get(r, 'merk'), 80), perusahaan: clean(get(r, 'perusahaan'), 60),
          hm: numOrNull(get(r, 'hm')), tgl_recom, tgl_lulus, status, e_drive: serialToIso(get(r, 'drive')), ket: clean(get(r, 'ket'), 300), devs: [],
        };
        if (seen.has(cur.kode)) { dupes += 1; cur._dup = true; } else seen.set(cur.kode, true);
        units.push(cur); n += 1;
      }
      const dev = clean(get(r, 'deviasi'), 300);
      if (cur && dev && !/^no\s*deviasi$/i.test(dev)) {
        const fu = clean(get(r, 'fu'), 20).toUpperCase();
        cur.devs.push({ d: dev, kb: clean(get(r, 'kb'), 5).toUpperCase(), pic: clean(get(r, 'pic'), 30).toUpperCase(), fu: ['OPEN', 'PROGRESS', 'CLOSED'].includes(fu) ? fu : 'OPEN' });
      }
    });
    info.push({ area: name, units: n });
  });
  return { units: units.filter((u) => !u._dup), info, dupes };
}
