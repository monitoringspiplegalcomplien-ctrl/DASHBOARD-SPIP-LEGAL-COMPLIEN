import { serialToIso } from './recomShared';
import { matchJenis } from './kalibrasiShared';
import { matchP2hTemplate } from './p2hTemplates';

// Pembaca baris Excel untuk impor Kalibrasi dan unit P2H. Fungsi murni (tanpa XLSX) supaya mudah diuji:
// sheets = [{ name, aoa }] hasil sheet_to_json(header:1, raw:true).

const norm = (v) => String(v ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const txt = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();

// Mencari baris header (8 baris pertama) yang memuat semua kolom wajib. Alias dibandingkan tanpa spasi dan tanda baca.
export function readRows(sheets, aliases, need) {
  const out = [];
  sheets.forEach(({ name, aoa }) => {
    for (let h = 0; h < Math.min(aoa.length, 8); h++) {
      const heads = aoa[h].map(norm);
      const col = {};
      Object.entries(aliases).forEach(([k, al]) => { const i = heads.findIndex((x) => al.includes(x)); if (i >= 0) col[k] = i; });
      if (need.every((k) => col[k] !== undefined)) {
        aoa.slice(h + 1).forEach((r, i) => {
          if (r.every((c) => c === '' || c == null)) return;
          const o = { _sheet: name, _row: h + i + 2 };
          Object.keys(aliases).forEach((k) => { o[k] = col[k] === undefined ? '' : r[col[k]]; });
          out.push(o);
        });
        break;
      }
    }
  });
  return out;
}

export const KAL_ALIASES = {
  kode: ['kodealat', 'kode', 'kodeunit'],
  jenis: ['jenisalat', 'jenis'],
  merk: ['merktype', 'merk', 'merkmodel'],
  seri: ['noseri', 'nomorseri', 'seri'],
  lokasi: ['lokasi'],
  ket: ['keteranganalat', 'keterangan'],
  tgl: ['tanggalkalibrasi', 'tglkalibrasi', 'tanggal'],
  berlaku: ['berlakusampai', 'kedaluwarsa', 'kadaluarsa', 'expired', 'tanggalexpired'],
  lembaga: ['lembaga', 'laboratorium', 'lab', 'lembagakalibrasi'],
  nosert: ['nosertifikat', 'nomorsertifikat', 'sertifikat'],
  catatan: ['catatankalibrasi', 'catatan'],
};

// kind: cal (riwayat kalibrasi, alat dibuat bila belum ada), alat (alat baru tanpa riwayat), dup (dilewati), err (perlu diperbaiki).
export function parseKalibrasi(sheets, knownKodes, today) {
  const known = new Set([...knownKodes].map((k) => String(k).toLowerCase()));
  const seen = new Set();
  return readRows(sheets, KAL_ALIASES, ['kode']).map((r) => {
    const kode = txt(r.kode);
    const j = matchJenis(txt(r.jenis));
    const tgl = serialToIso(r.tgl); const berlaku = serialToIso(r.berlaku);
    const o = { n: r._row, sheet: r._sheet, kode, jenis: j ? j.key : '', jenisTxt: txt(r.jenis), merk: txt(r.merk), seri: txt(r.seri), lokasi: txt(r.lokasi), ket: txt(r.ket), tgl, berlaku, lembaga: txt(r.lembaga), noSert: txt(r.nosert), catatan: txt(r.catatan) };
    const exists = known.has(kode.toLowerCase());
    const hasCal = !!(txt(r.tgl) || txt(r.berlaku) || o.lembaga || o.noSert);
    if (kode.length < 2) return { ...o, kind: 'err', why: 'Kode alat kosong' };
    if (!exists && !j) return { ...o, kind: 'err', why: `Jenis "${o.jenisTxt}" tidak dikenal` };
    if (hasCal) {
      if (!tgl) return { ...o, kind: 'err', why: 'Tanggal kalibrasi kosong atau tidak terbaca' };
      if (tgl > today) return { ...o, kind: 'err', why: 'Tanggal kalibrasi melewati hari ini' };
      if (!berlaku || berlaku <= tgl) return { ...o, kind: 'err', why: 'Berlaku sampai kosong atau tidak setelah tanggal kalibrasi' };
      if (o.lembaga.length < 2) return { ...o, kind: 'err', why: 'Lembaga kosong' };
      if (o.noSert.length < 2) return { ...o, kind: 'err', why: 'No. sertifikat kosong' };
      const key = `${kode.toLowerCase()}|${tgl}|${berlaku}`;
      if (seen.has(key)) return { ...o, kind: 'dup', why: 'Baris ganda dalam file' };
      seen.add(key);
      return { ...o, kind: 'cal', why: exists ? 'Riwayat kalibrasi' : 'Alat baru + riwayat kalibrasi' };
    }
    if (exists) return { ...o, kind: 'dup', why: 'Alat sudah terdaftar' };
    const k = kode.toLowerCase();
    if (seen.has(k)) return { ...o, kind: 'dup', why: 'Baris ganda dalam file' };
    seen.add(k);
    return { ...o, kind: 'alat', why: 'Alat baru' };
  });
}

export const P2H_ALIASES = {
  kode: ['kodeunit', 'kode', 'kodealat'],
  jenis: ['jenisalat', 'jenis'],
  lokasi: ['lokasi'],
  ket: ['keterangan'],
};

// kind: new (unit baru), dup (sudah terdaftar atau ganda), err.
export function parseP2h(sheets, knownKodes) {
  const known = new Set([...knownKodes].map((k) => String(k).toLowerCase()));
  const seen = new Set();
  return readRows(sheets, P2H_ALIASES, ['kode', 'jenis']).map((r) => {
    const kode = txt(r.kode); const t = matchP2hTemplate(txt(r.jenis));
    const o = { n: r._row, kode, jenisTxt: txt(r.jenis), tpl: t ? t.key : '', tplName: t ? t.name : '', lokasi: txt(r.lokasi), ket: txt(r.ket) };
    if (kode.length < 2) return { ...o, kind: 'err', why: 'Kode unit kosong' };
    if (!t) return { ...o, kind: 'err', why: `Jenis alat "${o.jenisTxt}" tidak dikenal` };
    const k = kode.toLowerCase();
    if (known.has(k)) return { ...o, kind: 'dup', why: 'Unit sudah terdaftar' };
    if (seen.has(k)) return { ...o, kind: 'dup', why: 'Baris ganda dalam file' };
    seen.add(k);
    return { ...o, kind: 'new', why: 'Unit baru' };
  });
}
