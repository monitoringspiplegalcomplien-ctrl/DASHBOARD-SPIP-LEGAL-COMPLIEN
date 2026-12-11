'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

// Mode scan QR untuk operator P2H: kamera membaca QR di unit lalu langsung membuka form P2H unit itu.
// Memakai BarcodeDetector bawaan browser (Chrome / Edge Android). Bila tidak tersedia, operator bisa
// memakai kamera HP biasa (ketuk tautan QR) atau mengetik kode unit.
export default function P2hScanner() {
  const router = useRouter();
  const video = useRef(null);
  const stream = useRef(null);
  const timer = useRef(null);
  const busy = useRef(false);
  const [on, setOn] = useState(false);
  const [err, setErr] = useState('');
  const [kode, setKode] = useState('');
  const [looking, setLooking] = useState(false);
  const [supported, setSupported] = useState(true);

  useEffect(() => {
    setSupported(typeof window !== 'undefined' && 'BarcodeDetector' in window && !!navigator.mediaDevices?.getUserMedia);
    return stop;
  }, []);

  function stop() {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    if (stream.current) stream.current.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setOn(false);
  }

  async function open(text) {
    const s = String(text || '').trim();
    const m = s.match(/\/p2h\/([a-z0-9]{6,24})(?:[/?#]|$)/);
    if (m) {
      stop();
      router.push(`/p2h/${m[1]}`);
      return true;
    }
    if (/\/i\/[a-z0-9]{6,24}/.test(s)) {
      setErr('QR ini milik checklist inspeksi SPIP, bukan QR P2H. Scan QR P2H yang ditempel di unit.');
      return false;
    }
    return false;
  }

  async function start() {
    setErr('');
    try {
      const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      stream.current = st;
      setOn(true);
      await new Promise((r) => setTimeout(r, 50));
      const v = video.current;
      if (!v) return;
      v.srcObject = st;
      await v.play().catch(() => {});
      const det = new window.BarcodeDetector({ formats: ['qr_code'] });
      timer.current = setInterval(async () => {
        if (busy.current || !video.current || video.current.readyState < 2) return;
        busy.current = true;
        try {
          const codes = await det.detect(video.current);
          if (codes && codes.length) await open(codes[0].rawValue);
        } catch {}
        busy.current = false;
      }, 300);
    } catch (e) {
      stop();
      setErr(
        e && e.name === 'NotAllowedError'
          ? 'Izin kamera ditolak. Izinkan kamera pada browser, atau ketik kode unit di bawah.'
          : 'Kamera tidak bisa dibuka. Ketik kode unit di bawah, atau scan memakai kamera HP biasa.'
      );
    }
  }

  async function lookup(e) {
    e.preventDefault();
    setErr('');
    const v = kode.trim();
    if (v.length < 2) return setErr('Ketik kode unit.');
    setLooking(true);
    try {
      const res = await fetch(`/api/p2h?kode=${encodeURIComponent(v)}`);
      const d = await res.json().catch(() => ({}));
      if (!res.ok) setErr(d.error || 'Unit tidak ditemukan.');
      else router.push(`/p2h/${d.slug}`);
    } catch {
      setErr('Tidak bisa terhubung. Periksa sinyal lalu coba lagi.');
    }
    setLooking(false);
  }

  return (
    <section className="ck-card p2h-scan">
      <h2 className="ck-h2">Scan QR unit</h2>
      {on ? (
        <>
          <div className="p2h-cam">
            <video ref={video} muted playsInline />
            <span className="p2h-frame" aria-hidden="true" />
          </div>
          <p className="muted small">Arahkan kamera ke QR yang menempel di unit. Form P2H terbuka otomatis.</p>
          <button type="button" className="ck-btn ghost" onClick={stop}>Tutup kamera</button>
        </>
      ) : (
        <>
          {supported ? (
            <button type="button" className="ck-btn ck-btn-full" onClick={start}>Buka kamera dan scan QR</button>
          ) : (
            <p className="ck-banner warn">Browser ini belum mendukung scan di dalam halaman. Buka kamera bawaan HP, arahkan ke QR unit, lalu ketuk tautan yang muncul. Atau ketik kode unit di bawah.</p>
          )}
        </>
      )}
      {err && <p className="ck-err" role="alert">{err}</p>}
      <form className="p2h-kode" onSubmit={lookup}>
        <label className="ck-field">
          <span>Atau ketik kode unit</span>
          <input autoCapitalize="characters" autoComplete="off" placeholder="mis. FL-01" value={kode} onChange={(e) => setKode(e.target.value)} maxLength={40} />
        </label>
        <button className="ck-btn ghost" disabled={looking}>{looking ? 'Mencari…' : 'Buka form P2H'}</button>
      </form>
    </section>
  );
}
