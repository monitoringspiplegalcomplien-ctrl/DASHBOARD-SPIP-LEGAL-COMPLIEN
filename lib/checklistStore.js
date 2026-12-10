import { db } from './db';
import { TEMPLATES } from './checklists';

// Checklist = bawaan (lib/checklists.js) + perubahan dan tambahan dari mode edit (tabel checklist_custom).
// Perubahan menimpa bawaan dengan kode yang sama; checklist baru diberi kode c_xxxx.
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function kwList(kw) {
  return String(kw || '').split(/[,\n]/).map((x) => x.trim().toLowerCase()).filter((x) => x.length >= 2);
}
function kwRegex(kw) {
  const l = kwList(kw);
  return l.length ? new RegExp(l.map(esc).join('|')) : null;
}

export async function loadTemplates({ withHidden = false } = {}) {
  let rows = [];
  try {
    rows = await db()`SELECT k, n, ref, q, kw, hidden, updated_at::text AS ver FROM checklist_custom ORDER BY created_at, k`;
  } catch {
    rows = [];
  }
  const ov = new Map(rows.map((r) => [r.k, r]));
  const base = TEMPLATES.map((t) => {
    const o = ov.get(t.k);
    if (!o) return { ...t, kw: '', src: 'bawaan', hidden: false, ver: '' };
    const q = Array.isArray(o.q) && o.q.length ? o.q : t.q;
    return { k: t.k, n: o.n || t.n, ref: o.ref, q, r: kwRegex(o.kw) || t.r, kw: o.kw || '', src: 'diubah', hidden: !!o.hidden, ver: o.ver };
  });
  const custom = rows
    .filter((r) => !TEMPLATES.some((t) => t.k === r.k))
    .map((r) => ({ k: r.k, n: r.n, ref: r.ref, q: Array.isArray(r.q) ? r.q : [], r: kwRegex(r.kw), kw: r.kw, src: 'baru', hidden: !!r.hidden, ver: r.ver }));
  const all = [...custom, ...base];
  return withHidden ? all : all.filter((t) => !t.hidden || t.k === TEMPLATES[TEMPLATES.length - 1].k);
}

export async function templateForAsset(asset) {
  const list = await loadTemplates();
  const fallback = list[list.length - 1];
  for (const raw of [asset.detail_jenis, asset.jenis, asset.kategori]) {
    const s = String(raw || '').toLowerCase().trim();
    if (!s) continue;
    for (const t of list) if (t.r && t.r.test(s)) return t;
  }
  return fallback;
}

// Termasuk checklist yang disembunyikan, supaya riwayat inspeksi lama tetap terbaca.
export async function getTemplateAsync(key) {
  const list = await loadTemplates({ withHidden: true });
  return list.find((t) => t.k === key) || null;
}

export async function publicTemplatesAsync() {
  return (await loadTemplates()).map((t) => ({ key: t.k, name: t.n, ref: t.ref || '', items: t.q }));
}
