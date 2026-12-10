import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

// Halaman ini sudah digabung ke Data & Excel.
export default function Page({ searchParams }) {
  const u = new URLSearchParams();
  Object.entries(searchParams || {}).forEach(([k, v]) => { const x = Array.isArray(v) ? v[0] : v; if (x) u.set(k, String(x)); });
  u.set('tab', 'checklist');
  redirect(`/admin/import?${u.toString()}`);
}
