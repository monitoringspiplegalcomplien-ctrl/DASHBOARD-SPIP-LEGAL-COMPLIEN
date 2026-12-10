import './globals.css';
import { Sora, Inter } from 'next/font/google';

const head = Sora({ subsets: ['latin'], variable: '--font-head', display: 'swap' });
const body = Inter({ subsets: ['latin'], variable: '--font-body', display: 'swap' });

export const metadata = {
  title: { default: 'Monitoring SPIP & Legal Compliance', template: '%s · Monitoring SPIP & Legal Compliance' },
  description: 'Monitoring SPIP (Sarana, Prasarana, Instalasi, Peralatan) dan kepatuhan legal: uji riksa, kalibrasi, sertifikat keahlian, P2H.',
  robots: { index: false, follow: false },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#053c3a',
};

export default function RootLayout({ children }) {
  return (
    <html lang="id" className={`${head.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
