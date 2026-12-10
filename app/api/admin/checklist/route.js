import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { isUnlockedReq } from '@/lib/guard';
import { TEMPLATES } from '@/lib/checklists';
import { kwList, loadTemplates } from '@/lib/checklistStore';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const bad = (error, status = 400) => NextResponse.json({ error }, { status });
const one = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const isBuiltin = (k) => TEMPLATES.some((t) => t.k === k);

function newKey(n) {
  const slug = n.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 30) || 'baru';
  return `c_${slug}_${Math.random().toString(36).slice(2, 7)}`;
}

// Edit dan tambah checklist. Hanya admin yang sudah login dan membuka kunci (kata sandi).
export async function POST(req) {
  if (!(await isUnlockedReq(req))) return bad('Terkunci. Buka kunci terlebih dahulu.', 423);
  const body = await req.json().catch(() => null);
  if (!body) return bad('Data tidak terbaca.');
  const sql = db();
  const k = one(body.k, 80);

  if (body.action === 'save') {
    const n = one(body.n, 120);
    const ref = one(body.ref, 400);
    const kw = kwList(body.kw).slice(0, 20).join(', ');
    const q = (Array.isArray(body.q) ? body.q : String(body.q || '').split('\n')).map((x) => one(x, 400)).filter(Boolean);
    if (n.length < 3) return bad('Nama checklist minimal 3 huruf.');
    if (q.length < 1) return bad('Isi minimal satu poin pemeriksaan.');
    if (q.length > 80) return bad('Maksimal 80 poin per checklist.');
    if (new Set(q).size !== q.length) return bad('Ada poin yang sama persis. Hapus duplikatnya.');
    if (k && !/^[a-z0-9_]{2,80}$/.test(k)) return bad('Kode checklist tidak valid.');
    if (!k && !kw) return bad('Isi kata kunci agar checklist baru dipilih otomatis untuk jenis aset yang sesuai.');
    const key = k || newKey(n);
    if (k && !isBuiltin(k)) {
      const ex = await sql`SELECT 1 FROM checklist_custom WHERE k = ${k}`;
      if (!ex[0]) return bad('Checklist tidak ditemukan.', 404);
    }
    await sql`
      INSERT INTO checklist_custom (k, n, ref, q, kw) VALUES (${key}, ${n}, ${ref}, ${JSON.stringify(q)}::jsonb, ${kw})
      ON CONFLICT (k) DO UPDATE SET n = EXCLUDED.n, ref = EXCLUDED.ref, q = EXCLUDED.q, kw = EXCLUDED.kw, updated_at = now()`;
    return NextResponse.json({ ok: true, k: key });
  }

  // Impor dari Excel: nama sama dengan checklist yang ada = perbarui poin; nama baru = checklist baru.
  if (body.action === 'import') {
    const items = Array.isArray(body.items) ? body.items.slice(0, 100) : [];
    if (!items.length) return bad('Tidak ada checklist untuk diimpor.');
    const update = body.mode !== 'skip';
    const nm = (x) => String(x || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const existing = await loadTemplates({ withHidden: true });
    const byName = new Map(existing.map((t) => [nm(t.n), t]));
    let added = 0; let updated = 0; let skipped = 0;
    const errs = [];
    for (const it of items) {
      const n = one(it.n, 120);
      const q = [...new Set((Array.isArray(it.q) ? it.q : []).map((x) => one(x, 400)).filter(Boolean))];
      if (n.length < 3) { errs.push('Ada nama checklist kurang dari 3 huruf.'); continue; }
      if (!q.length) { errs.push(`"${n}": tidak ada poin pemeriksaan.`); continue; }
      if (q.length > 80) { errs.push(`"${n}": maksimal 80 poin (ada ${q.length}).`); continue; }
      const ex = byName.get(nm(n));
      if (ex) {
        if (!update) { skipped += 1; continue; }
        const ref = one(it.ref, 400) || ex.ref || '';
        const kw = kwList(it.kw).slice(0, 20).join(', ') || ex.kw || '';
        await sql`
          INSERT INTO checklist_custom (k, n, ref, q, kw) VALUES (${ex.k}, ${ex.n}, ${ref}, ${JSON.stringify(q)}::jsonb, ${kw})
          ON CONFLICT (k) DO UPDATE SET n = EXCLUDED.n, ref = EXCLUDED.ref, q = EXCLUDED.q, kw = EXCLUDED.kw, hidden = false, updated_at = now()`;
        updated += 1;
      } else {
        const kw = kwList(it.kw).slice(0, 20).join(', ') || kwList(n.toLowerCase().replace(/\([^)]*\)/g, '')).join(', ');
        if (!kw) { errs.push(`"${n}": isi kata kunci jenis aset.`); continue; }
        const key = newKey(n);
        await sql`
          INSERT INTO checklist_custom (k, n, ref, q, kw) VALUES (${key}, ${n}, ${one(it.ref, 400)}, ${JSON.stringify(q)}::jsonb, ${kw})`;
        byName.set(nm(n), { k: key, n, ref: '', kw });
        added += 1;
      }
    }
    if (!added && !updated && !skipped) return bad(errs.slice(0, 6).join(' ') || 'Tidak ada yang diimpor.');
    return NextResponse.json({ ok: true, added, updated, skipped, errors: errs.slice(0, 10) });
  }

  if (!k) return bad('Checklist tidak dikenal.');

  if (body.action === 'hide' || body.action === 'show') {
    const hidden = body.action === 'hide';
    if (isBuiltin(k) && k === TEMPLATES[TEMPLATES.length - 1].k) return bad('Checklist umum dipakai sebagai cadangan dan tidak bisa disembunyikan.');
    const t = TEMPLATES.find((x) => x.k === k);
    // Baris bawaan yang belum pernah diubah dibuat dulu dengan isi bawaan agar status sembunyi tersimpan.
    await sql`
      INSERT INTO checklist_custom (k, n, ref, q, kw, hidden)
      VALUES (${k}, ${t ? t.n : ''}, ${t ? t.ref || '' : ''}, ${JSON.stringify(t ? t.q : [])}::jsonb, '', ${hidden})
      ON CONFLICT (k) DO UPDATE SET hidden = ${hidden}, updated_at = now()`;
    return NextResponse.json({ ok: true });
  }

  if (body.action === 'reset') {
    if (!isBuiltin(k)) return bad('Hanya checklist bawaan yang bisa dikembalikan.');
    await sql`DELETE FROM checklist_custom WHERE k = ${k}`;
    return NextResponse.json({ ok: true });
  }

  if (body.action === 'delete') {
    if (isBuiltin(k)) return bad('Checklist bawaan tidak dihapus. Pakai Sembunyikan.');
    const used = await sql`SELECT COUNT(*)::int AS n FROM inspections WHERE template_key = ${k}`;
    if (used[0].n > 0) {
      await sql`UPDATE checklist_custom SET hidden = true, updated_at = now() WHERE k = ${k}`;
      return NextResponse.json({ ok: true, hidden: true, used: used[0].n });
    }
    await sql`DELETE FROM checklist_custom WHERE k = ${k}`;
    return NextResponse.json({ ok: true });
  }

  return bad('Aksi tidak dikenal.');
}
