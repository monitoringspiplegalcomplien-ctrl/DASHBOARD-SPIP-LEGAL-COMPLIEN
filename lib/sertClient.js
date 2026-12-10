// Unggah dan ambil file sertifikat (PDF, JPG, PNG) per potongan supaya file besar tidak terhalang batas body.
export const MAX_SERT_FILE = 25 * 1024 * 1024;
const CHUNK = 3 * 1024 * 1024;

export async function uploadSertFile(file) {
  let id = null;
  for (let off = 0, part = 0; off < file.size || part === 0; off += CHUNK, part += 1) {
    const headers = { 'x-filename': encodeURIComponent(file.name) };
    const q = part > 0 && id ? `?part=${part}&id=${id}` : '';
    if (part > 0 && !id) throw new Error('Unggahan terputus: ID file belum diterima. Coba unggah ulang.');
    const res = await fetch(`/api/admin/sertifikat/file${q}`, { method: 'POST', headers, body: file.slice(off, off + CHUNK) });
    if (res.status === 423) return { locked: true };
    const d = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(d.error || 'Gagal mengunggah file.');
    if (!d.id) throw new Error('Server tidak mengembalikan ID file.');
    id = d.id;
  }
  return { id };
}

export async function fetchSertUrl(id) {
  const m = await (await fetch(`/api/admin/sertifikat/file?id=${id}&meta=1`, { cache: 'no-store' })).json();
  if (!m.size) throw new Error(m.error || 'File tidak ditemukan.');
  // File kecil dibuka lewat alamat langsung (andal di HP, Safari, dan aplikasi); file besar lewat blob.
  if (m.size <= m.chunk) {
    const t = await fetch(`/api/admin/sertifikat/file?id=${id}&view=1`, { cache: 'no-store', headers: { Range: 'bytes=0-0' } });
    if (!t.ok) { const e = await t.json().catch(() => ({})); throw new Error(e.error || 'File tidak bisa dibuka.'); }
    return `/api/admin/sertifikat/file?id=${id}&view=1`;
  }
  const parts = [];
  for (let i = 0; i * m.chunk < m.size; i += 1) {
    const r = await fetch(`/api/admin/sertifikat/file?id=${id}&part=${i}`, { cache: 'no-store' });
    if (!r.ok) throw new Error('Gagal mengambil file.');
    parts.push(await r.arrayBuffer());
  }
  return URL.createObjectURL(new Blob(parts, { type: m.mime }));
}
