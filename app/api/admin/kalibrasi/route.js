import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { isUnlockedReq } from '@/lib/guard';
import { isDate, jakartaToday } from '@/lib/format';
import { KAL_BY_KEY, matchJenis } from '@/lib/kalibrasiShared';
import { cleanText } from '@/lib/validate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const bad = (error, status = 400) => NextResponse.json({ error }, { status });

// POST {act:'alat', kode, jenis, merk, no_seri, lokasi, keterangan} atau {act:'alat', bulk} (KODE; jenis; merk; no seri; lokasi),
// atau {act:'log', alat_id, tgl, berlaku, lembaga, no_sertifikat, catatan, file_id}, atau {act:'hapus_log', id}. Terkunci kata sandi.
export async function POST(req) {
  if (!(await isUnlockedReq(req))) return bad('Terkunci. Buka kunci terlebih dahulu.', 423);
  const b = await req.json().catch(() => null);
  if (!b) return bad('Data tidak terbaca.');
  const sql = db();

  if (b.act === 'alat') {
    const rows = [];
    if (typeof b.bulk === 'string' && b.bulk.trim()) {
      const lines = b.bulk.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 300);
      for (let i = 0; i < lines.length; i++) {
        const [kode, jenis, merk = '', seri = '', lokasi = ''] = lines[i].split(/[;\t|]/).map((s) => s.trim());
        const j = matchJenis(jenis);
        if (!kode) return bad(`Baris ${i + 1}: kode alat kosong.`);
        if (!j) return bad(`Baris ${i + 1}: jenis "${jenis || ''}" tidak dikenal.`);
        rows.push({ kode: cleanText(kode, 40), jenis: j.key, merk: cleanText(merk, 80), seri: cleanText(seri, 60), lokasi: cleanText(lokasi, 80), ket: '' });
      }
    } else {
      const j = KAL_BY_KEY[String(b.jenis || '')];
      const kode = cleanText(b.kode, 40);
      if (kode.length < 2) return bad('Kode alat wajib diisi (minimal 2 karakter).');
      if (!j) return bad('Pilih jenis alat.');
      rows.push({ kode, jenis: j.key, merk: cleanText(b.merk, 80), seri: cleanText(b.no_seri, 60), lokasi: cleanText(b.lokasi, 80), ket: cleanText(b.keterangan, 120) });
    }
    if (!rows.length) return bad('Tidak ada data.');
    let added = 0;
    const skipped = [];
    for (const r of rows) {
      const ex = await sql`SELECT 1 FROM kalibrasi_alat WHERE is_active AND lower(kode) = ${r.kode.toLowerCase()}`;
      if (ex.length) { skipped.push(r.kode); continue; }
      await sql`INSERT INTO kalibrasi_alat (kode, jenis_key, merk, no_seri, lokasi, keterangan) VALUES (${r.kode}, ${r.jenis}, ${r.merk}, ${r.seri}, ${r.lokasi}, ${r.ket})`;
      added += 1;
    }
    if (!added) return bad(`Kode sudah terdaftar: ${skipped.slice(0, 5).join(', ')}.`, 409);
    return NextResponse.json({ ok: true, added, skipped });
  }

  if (b.act === 'log') {
    const alatId = Number(b.alat_id);
    const tgl = String(b.tgl || '');
    const berlaku = String(b.berlaku || '');
    const lembaga = cleanText(b.lembaga, 120);
    const noSert = cleanText(b.no_sertifikat, 80);
    const catatan = cleanText(b.catatan, 300);
    const fileId = Number.isInteger(Number(b.file_id)) && Number(b.file_id) > 0 ? Number(b.file_id) : null;
    if (!alatId) return bad('Alat tidak dikenal.');
    if (!isDate(tgl) || tgl > jakartaToday()) return bad('Tanggal kalibrasi wajib diisi dan tidak boleh melewati hari ini.');
    if (!isDate(berlaku)) return bad('Tanggal berlaku sampai wajib diisi.');
    if (berlaku <= tgl) return bad('Berlaku sampai harus setelah tanggal kalibrasi.');
    if (lembaga.length < 2) return bad('Isi lembaga / laboratorium yang mengkalibrasi.');
    if (noSert.length < 2) return bad('Isi nomor sertifikat kalibrasi.');
    const a = await sql`SELECT id FROM kalibrasi_alat WHERE id = ${alatId}`;
    if (!a.length) return bad('Alat tidak ditemukan.', 404);
    if (fileId) {
      const f = await sql`SELECT 1 FROM kalibrasi_file WHERE id = ${fileId}`;
      if (!f.length) return bad('File sertifikat tidak ditemukan. Unggah ulang.');
    }
    await sql`INSERT INTO kalibrasi_log (alat_id, tgl_kalibrasi, berlaku_sampai, lembaga, no_sertifikat, catatan, file_id)
              VALUES (${alatId}, ${tgl}::date, ${berlaku}::date, ${lembaga}, ${noSert}, ${catatan}, ${fileId})`;
    return NextResponse.json({ ok: true });
  }

  // Impor dari pembacaan sertifikat: tiap baris = satu kalibrasi, alat yang belum ada dibuat otomatis.
  if (b.act === 'impor') {
    const list = Array.isArray(b.rows) ? b.rows.slice(0, 60) : [];
    if (!list.length) return bad('Tidak ada data.');
    const today = jakartaToday();
    const clean = [];
    for (let i = 0; i < list.length; i++) {
      const r = list[i] || {};
      const n = `Baris ${i + 1}`;
      const tgl = String(r.tgl || ''); const berlaku = String(r.berlaku || '');
      const kode = cleanText(r.kode, 40);
      const alatId = Number(r.alat_id) || 0;
      if (!alatId && kode.length < 2) return bad(`${n}: pilih alat atau isi kode alat.`);
      if (!alatId && !KAL_BY_KEY[String(r.jenis || '')]) return bad(`${n}: pilih jenis alat.`);
      if (!isDate(tgl) || tgl > today) return bad(`${n}: tanggal kalibrasi wajib diisi dan tidak boleh melewati hari ini.`);
      if (!isDate(berlaku) || berlaku <= tgl) return bad(`${n}: tanggal berlaku sampai wajib diisi dan harus setelah tanggal kalibrasi.`);
      const lembaga = cleanText(r.lembaga, 120); const noSert = cleanText(r.no_sertifikat, 80);
      if (lembaga.length < 2) return bad(`${n}: isi lembaga kalibrasi.`);
      if (noSert.length < 2) return bad(`${n}: isi nomor sertifikat.`);
      const fileId = Number.isInteger(Number(r.file_id)) && Number(r.file_id) > 0 ? Number(r.file_id) : null;
      clean.push({ alatId, kode, jenis: String(r.jenis || ''), merk: cleanText(r.merk, 80), seri: cleanText(r.no_seri, 60), lokasi: cleanText(r.lokasi, 80), tgl, berlaku, lembaga, noSert, catatan: cleanText(r.catatan, 300), fileId });
    }
    let saved = 0; let created = 0; let skipped = 0;
    const made = {};
    for (const r of clean) {
      let id = r.alatId;
      if (id) {
        const a = await sql`SELECT id FROM kalibrasi_alat WHERE id = ${id}`;
        if (!a.length) return bad(`Alat ${r.kode || id} tidak ditemukan.`, 404);
      } else {
        const key = r.kode.toLowerCase();
        if (made[key]) id = made[key];
        else {
          const ex = await sql`SELECT id FROM kalibrasi_alat WHERE is_active AND lower(kode) = ${key}`;
          if (ex.length) id = Number(ex[0].id);
          else {
            const ins = await sql`INSERT INTO kalibrasi_alat (kode, jenis_key, merk, no_seri, lokasi, keterangan) VALUES (${r.kode}, ${r.jenis}, ${r.merk}, ${r.seri}, ${r.lokasi}, '') RETURNING id`;
            id = Number(ins[0].id); created += 1;
          }
          made[key] = id;
        }
      }
      if (r.fileId) {
        const f = await sql`SELECT 1 FROM kalibrasi_file WHERE id = ${r.fileId}`;
        if (!f.length) r.fileId = null;
      }
      const dup = await sql`SELECT 1 FROM kalibrasi_log WHERE alat_id = ${id} AND tgl_kalibrasi = ${r.tgl}::date AND berlaku_sampai = ${r.berlaku}::date`;
      if (dup.length) { skipped += 1; continue; }
      await sql`INSERT INTO kalibrasi_log (alat_id, tgl_kalibrasi, berlaku_sampai, lembaga, no_sertifikat, catatan, file_id)
                VALUES (${id}, ${r.tgl}::date, ${r.berlaku}::date, ${r.lembaga}, ${r.noSert}, ${r.catatan}, ${r.fileId})`;
      saved += 1;
    }
    return NextResponse.json({ ok: true, saved, created, skipped });
  }

  if (b.act === 'hapus_log') {
    const id = Number(b.id);
    if (!id) return bad('Riwayat tidak dikenal.');
    await sql`DELETE FROM kalibrasi_log WHERE id = ${id}`;
    return NextResponse.json({ ok: true });
  }
  return bad('Perintah tidak dikenal.');
}

// Ubah data alat atau aktifkan / nonaktifkan. Terkunci kata sandi.
export async function PUT(req) {
  if (!(await isUnlockedReq(req))) return bad('Terkunci. Buka kunci terlebih dahulu.', 423);
  const b = await req.json().catch(() => null);
  const id = Number(b && b.id);
  if (!id) return bad('Alat tidak dikenal.');
  const sql = db();
  const cur = (await sql`SELECT id, kode, jenis_key, merk, no_seri, lokasi, keterangan, is_active FROM kalibrasi_alat WHERE id = ${id}`)[0];
  if (!cur) return bad('Alat tidak ditemukan.', 404);
  const kode = b.kode == null ? cur.kode : cleanText(b.kode, 40);
  const jenis = b.jenis == null ? cur.jenis_key : String(b.jenis);
  const merk = b.merk == null ? cur.merk : cleanText(b.merk, 80);
  const seri = b.no_seri == null ? cur.no_seri : cleanText(b.no_seri, 60);
  const lokasi = b.lokasi == null ? cur.lokasi : cleanText(b.lokasi, 80);
  const ket = b.keterangan == null ? cur.keterangan : cleanText(b.keterangan, 120);
  const active = b.is_active == null ? cur.is_active : !!b.is_active;
  if (kode.length < 2) return bad('Kode alat wajib diisi.');
  if (!KAL_BY_KEY[jenis]) return bad('Jenis alat tidak dikenal.');
  if (active) {
    const dup = await sql`SELECT 1 FROM kalibrasi_alat WHERE is_active AND lower(kode) = ${kode.toLowerCase()} AND id <> ${id}`;
    if (dup.length) return bad('Kode alat sudah dipakai alat aktif lain.', 409);
  }
  await sql`UPDATE kalibrasi_alat SET kode = ${kode}, jenis_key = ${jenis}, merk = ${merk}, no_seri = ${seri}, lokasi = ${lokasi}, keterangan = ${ket}, is_active = ${active} WHERE id = ${id}`;
  return NextResponse.json({ ok: true });
}
