/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    instrumentationHook: true,
    // Halaman admin selalu ambil data terbaru, tidak memakai cache navigasi di browser.
    // Kerangka loading yang di-prefetch boleh dipakai ulang 30 detik agar klik terasa instan; data tetap diambil baru.
    staleTimes: { dynamic: 0, static: 30 },
  },
};

export default nextConfig;
