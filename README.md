# Monitoring SPIP & Legal Compliance

Dashboard SPIP (Ringkasan, Achievement, Mapping, Temuan) dengan checklist per aset. Next.js 14, Neon Postgres, deploy ke Vercel.

- Setiap aset punya link unik `/i/<kode>` dan QR sendiri. Link ini dibuka pemeriksa di lapangan.
- Kolom pemeriksa wajib berisi NRP (4 sampai 15 huruf atau angka), nama, dan tanggal.
- Setiap item SPIP menampilkan kategori **Sarana / Prasarana / Instalasi / Peralatan** beserta keterangannya.
- Data masuk lewat Excel (menu Data & Excel). Setiap aset baru otomatis mendapat link.

## 1. Database (Neon)

1. Buat project di https://neon.tech, salin connection string (`postgresql://...`).
2. Jalankan skema, pilih salah satu:
   - Buka **SQL Editor** di Neon, tempel isi `db/schema.sql`, jalankan.
   - Atau lokal: salin `.env.example` ke `.env.local`, isi `DATABASE_URL`, lalu `npm install && npm run db:setup`.

## 2. GitHub

```bash
git init
git add .
git commit -m "Monitoring SPIP & Legal Compliance"
git branch -M main
git remote add origin https://github.com/<akun>/<repo>.git
git push -u origin main
```

## 3. Vercel

1. **Add New Project**, impor repo GitHub tadi.
2. Isi Environment Variables:

| Nama | Isi |
|---|---|
| `DATABASE_URL` | connection string Neon |
| `ADMIN_PASSWORD` | password login admin |
| `SESSION_SECRET` | teks acak panjang (opsional, bawaannya memakai ADMIN_PASSWORD) |
| `APP_URL` | opsional, mis. `https://spip.perusahaan.com` agar link dan QR memakai domain tetap |

3. Deploy. Buka `/login`, masuk dengan `ADMIN_PASSWORD`.

## 4. Pemakaian

1. **Data & Excel**: unduh template, isi, impor. File ekspor Tableau (tab Mapping Detail Jenis & Lokasi) juga dikenali.
2. **QR**: cetak label QR, tempel di aset.
3. Pemeriksa scan QR, isi NRP dan nama, jawab checklist (Sesuai / Temuan / N/A), kirim.
4. Dashboard otomatis menghitung achievement. Temuan ditindaklanjuti lewat link yang sama atau menu Temuan.
5. **Data & Excel** juga bisa mengunduh data aset beserta link, dan riwayat inspeksi lengkap dengan NRP.

## Akses dan edit data

- **Mapping Detail Jenis & Lokasi terkunci**: buka dengan kata sandi yang sama dengan kata sandi login (berlaku 2 jam, bisa dikunci kembali). Perubahan data aset juga ditolak server bila Mapping masih terkunci.
- **Admin** masuk di `/login` dengan kunci admin: `ADMIN_PASSWORD` (environment variable) atau kata sandi bawaan `kb17161`. Setelah login, admin bisa melihat dashboard, mengimpor Excel, menambah, mengubah, dan menghapus aset di menu Mapping.
- **Selain admin** hanya bisa membuka link inspeksi `/i/<kode>` dan mengisi checklist. Halaman admin dan API admin selalu meminta login.

## Kode unit

- Isi lewat menu **Mapping** (Tambah aset / Edit) atau kolom **Kode Unit** di Excel (header `Kode Aset` atau `Kode Alat` juga dikenali).
- Kode tampil di tabel Mapping, label QR, halaman checklist, menu Temuan, dan ekspor Excel. Kolom ini juga bisa dicari.
- Kode ikut membentuk identitas aset, jadi beberapa aset sejenis di lokasi yang sama (mis. 5 APAR di workshop) bisa dibedakan dengan kode berbeda.
- Database lama: kolom dibuat otomatis saat server mulai. Bila gagal, jalankan `db/migrations/002-kode-aset.sql` di SQL Editor Neon.

## Status per bulan dan riwayat

- Periode bawaan Dashboard dan Achievement adalah **year to date** (1 Januari sampai hari ini) bila tidak ada filter tanggal; tombol Bulan ini / Bulan lalu / Tahun ini ada di bawah filter.
- Unit yang terakhir diinspeksi bulan lalu otomatis berstatus **Belum** pada bulan berjalan (Mapping, checklist, Achievement, Dashboard).
- Achievement dan Dashboard membaca riwayat di tabel `inspections`, jadi angka bulan-bulan lama tidak berubah walau unit sudah diinspeksi lagi bulan berikutnya.
- Menu **Riwayat**: matriks status Januari sampai Desember per kode unit, dan halaman Detail berisi semua inspeksi, pemeriksa, hasil per poin, serta tindak lanjut. Riwayat bulanan juga tampil di halaman checklist (QR).

## Bank checklist

Daftar lengkap ada di menu **Checklist** (bisa diunduh ke Excel beserta dasar regulasinya). Template khusus yang ditambahkan:

| Area | Template |
|---|---|
| TPS Limbah B3 | Kondisi fisik & fasilitas; Dokumen, pencatatan & kepatuhan |
| Pit stop | Area pengisian BBM & servis lapangan |
| Workshop | Kondisi area, K3 & housekeeping; Penyimpanan oli, B3, drum & tabung gas; Dokumen & kepatuhan SMKP |

Dasar acuan yang dipakai: UU 1/1970, PP 22/2021, Permen LHK 6/2021, Permen ESDM 26/2018, Kepmen ESDM 1827.K/30/MEM/2018, Kepdirjen Minerba 185.K/37.04/DJB/2019 (SMKP), serta Permenaker 4/1980, 8/2010, 12/2015, 15/2008, 5/2018, 37/2016, 8/2020. Poin pemeriksaan adalah draf: cocokkan dengan izin lingkungan, persetujuan teknis, SOP/IBPR perusahaan, dan regulasi terbaru, lalu ubah di `lib/checklists.js` bila perlu.

## Logo

Logo KPP Mining, CISS, dan ASTO ada di `public/logos` (kpp.png, ciss.png, asto.png). Ganti file itu untuk mengubah logo.

## Catatan

- Satu password admin bersama, belum per pengguna.
- Link checklist bersifat publik bagi yang tahu link (kode acak, sulit ditebak). Tidak ada pembatasan laju selain validasi NRP, batas tanggal mundur 90 hari, dan penjaga kirim ganda.
- Poin checklist adalah draf. Cocokkan dengan SOP perusahaan di `lib/checklists.js`.
- Kode ditulis tanpa bisa dijalankan di lingkungan pembuatnya. Jalankan `npm install && npm run build` dulu dan perbaiki bila ada error kecil.
- Impor mode "Samakan dengan file" tidak menghapus aset, hanya menandai tidak aktif, sehingga riwayat tetap aman.

## Pembaruan v4

- **Temuan**: tabel bergaris, peringkat dari terbanyak dan tersering, filter tanggal temuan, nama pemeriksa (NRP), dan saran pencegahan kecelakaan otomatis berdasarkan kata kunci temuan (lib/saran.js). Dasar regulasi pada saran adalah acuan awal, cocokkan dengan ketentuan perusahaan.
- **Mapping terkunci**: buka dengan kata sandi yang sama dengan login (berlaku 2 jam, tombol Kunci ulang tersedia). Perubahan data juga ditolak di server bila belum dibuka.
- **Checklist tools baru**: tyre changer, RAD, tyre inflator, jack pneumatic, impact, welding miller, acytelin, grinda tangan, cutting wheel, bor duduk, bor tangan, oven kawat las, rumah kompresor, kompresor udara, tabung kompresor, parit; poin parit juga ada di checklist Workshop.
- **Checklist publik** berbentuk tabel rapat (No, poin, Sesuai, Temuan, N/A).
- **QR**: tombol Unduh PNG per aset dengan pratinjau yang bisa diedit; Unduh semua lewat PPT.
- **PPT**: semua laporan (Dashboard, Achievement, Mapping, Riwayat, Riwayat unit, Temuan, QR, Daftar checklist) punya tombol PPT. Klik, edit di pratinjau (judul, isi sel, hapus/urut slide), lalu Unduh .pptx. Pustaka pptxgenjs ada di public/vendor (tidak perlu npm).
- **Achievement** tanpa filter tanggal otomatis year to date.

## Pembaruan v5

- **Data & Excel terkunci**: sama seperti Mapping, dibuka dengan kata sandi login. Impor (API) dan unduhan Data aset serta Template impor juga ditolak server bila belum dibuka.
- **Uji Riksa** (menu baru): daftar sertifikat terbaru per unit dengan status Berlaku, Segera habis (sisa 60 hari atau kurang), dan Kedaluwarsa; riwayat sertifikat per unit; tab uji riksa di halaman Riwayat unit; peringatan di Dashboard; unduh Excel dan PPT.
- **Input dengan pratinjau**: Tambah / impor menampilkan semua baris di tabel yang bisa diedit (status dihitung langsung) dan baru tersimpan setelah tombol Simpan. Sumber: isi manual, impor Excel (template tersedia), atau draf dari dokumen sertifikat yang dilampirkan. Menyimpan butuh kunci yang sama dengan Mapping.
- Tabel `uji_riksa` dibuat otomatis saat server mulai (db/migrations/003-uji-riksa.sql bila ingin manual).

## Pembaruan v6

- **Upload PDF uji riksa**: di Data & Excel > Tambah / impor, tombol Upload PDF (boleh beberapa file). PDF teks (mis. laporan CT053) dibaca otomatis menjadi baris sertifikat. PDF scan tidak bisa dibaca otomatis (tanpa OCR): tiap halaman jadi satu baris kosong, isi sambil melihat PDF lewat tombol PDF, lalu tombol Hapus baris kosong untuk halaman yang bukan sertifikat. PDF tersimpan di database (maks 25 MB per file, diunggah bertahap 3 MB) dan bisa dibuka dari daftar uji riksa dan riwayat unit. Tabel `uji_riksa_file` dibuat otomatis (db/migrations/004-uji-riksa-pdf.sql bila ingin manual).
- **Peringatan uji riksa berjalan** (running text) di atas semua halaman admin: unit kedaluwarsa dan segera habis. Berhenti saat disorot, klik membuka daftar. Tidak bergerak bila perangkat memilih "kurangi gerakan".
- **Semua unduhan dipindah ke Data & Excel > Pusat unduhan** (terkunci kata sandi login): PPT Dashboard, Achievement, Temuan, Riwayat, Mapping, QR semua aset, Daftar checklist, Uji riksa; Excel; dan per unit QR PNG serta PPT riwayat (cari unit). Halaman lain tidak lagi punya tombol unduh (Cetak tetap ada).

## Pembaruan v6.1

- **Checklist di HP**: tombol Kirim inspeksi dipindah ke akhir daftar (lebar penuh), bukan di bar bawah, sehingga tidak tertutup badge "Powered by Netlify". Bar bawah hanya menampilkan progres.
- **Header admin** gaya pill dengan ikon (tanpa tulisan/logo "S SPIP Monitor"); di HP menu berada di baris sendiri yang bisa digeser dan menu aktif otomatis ke tengah. Tombol Keluar berupa ikon bulat.
- Logo di banner Dashboard dan kotak keterangan kategori di bawah grafik dihapus.
- **Grafik Detail Jenis** per kategori diganti batang horizontal (sudah/belum inspeksi, ACH, jumlah temuan) yang lebih rapi untuk banyak item.

## Pembaruan v6.2

- **Temuan**: kolom dan slide Saran pencegahan dihapus; judul dan keterangan halaman Temuan, Achievement, dan Riwayat dihapus; dua tabel peringkat dibuat sejajar dan sama tinggi.
- **Tag peralatan rusak** (siap cetak A4, 2 tag per lembar): tombol "Tag rusak" per temuan yang masih menunggu, dan "Cetak semua tag peralatan rusak" di halaman Temuan (halaman `/admin/tag`). Isi: PERALATAN RUSAK, DILARANG DIOPERASIKAN / DO NOT OPERATE, data unit, keterangan kerusakan dari temuan, tindakan segera, QR unit, pernyataan tidak laik operasi, kolom tanda tangan (pemasang, pengawas, perbaikan, verifikasi laik operasi), dan dasar regulasi (UU 1/1970, Permen ESDM 26/2018, ditambah regulasi sesuai jenis kerusakan). Cocokkan kalimat dengan SOP perusahaan sebelum dipakai resmi.
- **Riwayat tanggal inspeksi**: kolom baru di halaman Riwayat (tanggal inspeksi tahun terpilih, hijau sesuai, kuning ada temuan).
- **OCR PDF scan uji riksa**: halaman tanpa teks dibaca otomatis di browser (tesseract.js dari CDN jsdelivr, butuh internet; data bahasa Indonesia diunduh sekali). Hasil perlu diperiksa, terutama nomor surat. Waktu sekitar 5–10 detik per halaman.
- **Lebih cepat**: dashboard memakai 1 query statistik (bukan 4) dan filter 1 query (bukan 6); kerangka loading dan garis progres muncul langsung saat tombol/link ditekan; indeks database baru (otomatis, atau jalankan `db/migrations/005-indeks-kinerja.sql`).

## Pembaruan v6.3
- Uji Riksa: judul halaman dihapus; ada panel persentase pencapaian (unit masih berlaku = Berlaku + Segera habis, dibagi total unit) beserta persen tiap status; tombol Edit per baris (terkunci kata sandi login) di `/admin/uji-riksa/edit?id=…`, juga di halaman riwayat unit. API: `PUT /api/admin/uji-riksa`.
- Data & Excel: daftar "Per unit: QR PNG dan PPT riwayat" dihapus. Di menu QR, tekan kartu QR untuk memilih Unduh PNG (pratinjau bisa diedit), PPT riwayat, atau buka checklist.
- Checklist: tombol "Mode edit / tambah" (`/admin/checklist?edit=1`, terkunci kata sandi login). Ubah nama, dasar regulasi, kata kunci pencocokan, dan poin; tambah checklist baru; sembunyikan atau kembalikan checklist bawaan. Data di tabel `checklist_custom` (dibuat otomatis, atau jalankan `db/migrations/006-checklist-custom.sql`). Checklist bawaan di `lib/checklists.js` tidak diubah.
- Dashboard: "Rincian tabel (angka lengkap dan ACH)" dihapus.
- Temuan: kartu baru "Persentase tindak lanjut" (ditindaklanjuti / total temuan) dengan bar.

## Pembaruan v6.4
- Teks layar kunci tidak lagi menyebut kata sandi login.
- Filter tanggal kosong secara bawaan (semua periode). Pilihan dropdown dan tanggal langsung diterapkan; kolom cari menunggu jeda mengetik. Catatan: dengan tanggal kosong, "Sudah" di Dashboard/Achievement berarti pernah diinspeksi; isi tanggal atau pakai tombol Bulan ini untuk hitungan per periode.
- Temuan: status Menunggu, Progres, Closing. Tombol Update per temuan (terkunci kata sandi) mencatat progres/closing beserta nama, NRP, tanggal, catatan. Kolom lead time (ke progres, progres → closing, total atau berjalan), rata-rata lead time, tabel lead time per kategori, dan Riwayat perbaikan. Tabel baru `finding_log` (otomatis, atau `db/migrations/007-finding-log.sql`). Tindak lanjut dari halaman checklist ikut tercatat sebagai closing.
- Menu Pengawas: peringkat pengawas (jumlah inspeksi, unit, hari, temuan, progres/closing dicatat) dan riwayat inspeksi per pengawas.

## Pembaruan v6.5: modul P2H (Pemeriksaan dan Perawatan Harian)
- Menu baru **P2H** di admin, dengan tiga tab: **Hasil P2H unit** (papan status hari ini: sudah/belum P2H, layak, layak dengan catatan, tidak layak; riwayat per unit; filter tanggal, jenis alat, status, cari), **Temuan P2H** (poin yang dinyatakan rusak, status Menunggu/Progres/Closing, tombol Update terkunci kata sandi, lead time, peringkat poin rusak), **Unit dan QR P2H** (daftarkan unit satu per satu atau banyak sekaligus, ubah, nonaktifkan, cetak/unduh QR).
- **Halaman operator tanpa login**: `/p2h` (mode scan QR lewat kamera, ketik kode unit, atau cari unit) dan `/p2h/<kode-unik>` (form P2H unit itu). QR di unit mengarah ke `/p2h/<kode-unik>`.
- **Form P2H**: NRP, nama, tanggal (hari ini atau kemarin untuk shift malam), shift, HM/jam kerja (untuk alat yang punya), poin per kelompok dengan jawaban Baik / Rusak / N/A, keterangan wajib bila Rusak, pernyataan operator. Status dihitung otomatis: poin **KRITIS** rusak = Tidak layak operasi; poin biasa rusak = Layak dengan catatan.
- **Form arsip** per P2H (`/admin/p2h/f/<id>`) siap cetak, dengan kolom tanda tangan operator dan pengawas.
- 11 jenis alat: Forklift, Merlo, Crane Truck, Over Head Crane, Air Compressor, Welding Machine, Blander/Brander dan tabung Asetilen-Oksigen, Travo Las, Grinda Tangan, Mesin Potong (Cutting Wheel), Hydraulic Press Filter. Daftar poin ada di `lib/p2hTemplates.js` (ubah di sana untuk menyesuaikan SOP; tandai `k: true` untuk poin kritis).
- Dasar rujukan yang dicantumkan di form: Permenaker 8/2020 (pesawat angkat dan angkut), Permenaker 38/2016 (pesawat tenaga dan produksi), Permenaker 37/2016 (bejana tekanan, tabung gas), KepmenESDM 1827 K/30/MEM/2018, manual pabrikan dan SOP. **Poin disusun dari praktik umum P2H dan rujukan tersebut, belum ditelaah Ahli K3. Minta Ahli K3/HSE/KTT memeriksa dan menyesuaikan sebelum dipakai resmi.**
- Tabel baru (dibuat otomatis saat aplikasi mulai, juga di `db/migrations/008-p2h.sql`): `p2h_unit`, `p2h_log`, `p2h_finding_log`. Data SPIP lama tidak berubah.
- Scan QR di dalam halaman memakai BarcodeDetector bawaan browser (Chrome/Edge Android, butuh HTTPS). Di browser lain (mis. Safari iPhone) operator memakai kamera HP biasa lalu mengetuk tautan QR, atau mengetik kode unit.

## v6.6 — Data Kalibrasi + perapihan kolom P2H

- **P2H**: Nama operator, NRP, dan HM / jam kerja kini kolom terpisah di hasil P2H, riwayat, temuan P2H, dan lembar cetak.
- **Menu Kalibrasi** (`/admin/kalibrasi`): daftar alat ukur (tyre inflator pressure gauge, torque wrench kritis 3 bln / rutin 6 bln / normal 12 bln, master torque analyzer 12 bln), status Berlaku / Segera habis (≤ 30 hari) / Expired / Belum kalibrasi, tanggal kalibrasi, berlaku sampai, sisa atau lewat, umur kalibrasi.
- **Sertifikat**: unggah PDF/JPG/PNG (maks 4 MB) saat mencatat kalibrasi; tampil sebagai "Lihat sertifikat". Riwayat kalibrasi tersimpan per alat.
- **Tag peringatan** (`/admin/kalibrasi/tag`): merah untuk belum kalibrasi / expired (DILARANG DIGUNAKAN), kuning untuk segera habis, hijau untuk terkalibrasi. 2 tag per A4; Cetak lalu pilih "Simpan sebagai PDF" untuk mengunduh. `?id=1,2` untuk alat tertentu.
- **Kelola alat** (`/admin/kalibrasi/alat`): tambah satu / banyak sekaligus (`KODE; jenis; merk; no seri; lokasi`), edit, nonaktifkan. Perubahan dikunci kata sandi seperti menu lain.
- Migrasi: `db/migrations/009-kalibrasi.sql` (otomatis dibuat juga lewat instrumentation.js).

## v6.7 — Sertifikat keahlian, impor checklist Excel, tag rusak khusus Peralatan

- **Nama aplikasi**: Monitoring SPIP & Legal Compliance (judul tab, halaman login, label form, footer PPT).
- **Impor Excel daftar checklist** (Data & Excel): kolom Item SPIP, Dasar regulasi / acuan, Poin pemeriksaan, Kata kunci jenis aset. Nama sama = poin diperbarui (atau dilewati), nama baru = checklist baru. Pratinjau dulu, terkunci kata sandi. Format sama dengan unduhan "Daftar checklist" (kini ada kolom Kata kunci) dan ada "Template impor checklist".
- **Tag rusak** hanya untuk kategori Peralatan (tombol di Temuan dan halaman cetak tag).
- **Sertifikat keahlian** (`/admin/sertifikat`): SIO / Lisensi K3, Ahli K3, BNSP, kompetensi pertambangan, P3K, penanggulangan kebakaran, izin internal. Status Aktif / Segera habis (≤ 60 hari) / Kedaluwarsa dihitung dari tanggal "berlaku sampai" di sertifikat. Upload PDF atau foto (JPG/PNG): teks dibaca langsung, hasil scan dibaca OCR (butuh internet), kolom terisi otomatis dan dapat diedit di pratinjau. Sertifikat lama tersimpan sebagai riwayat. Ekspor Excel tersedia di Data & Excel.
- Masa berlaku acuan: Lisensi K3 pesawat angkat-angkut 5 tahun (Permenaker 8/2020 Pasal 162, sudah dicek ke teks peraturan); BNSP umumnya 3 tahun; jenis lain mengikuti sertifikat. Cocokkan dengan Ahli K3 perusahaan.
- Migrasi: `db/migrations/010-sertifikat.sql` (juga otomatis lewat instrumentation.js).
- v6.7.1: pembacaan sertifikat dua halaman (depan + daftar unit kompetensi, mis. SKK konstruksi BNSP/LSP) digabung menjadi satu sertifikat; membaca "berlaku untuk 5 (lima) tahun" + "Ditetapkan di …, tanggal"; nomor sertifikat di baris bawah label; okupasi sebagai bidang; baris teks PDF dipisah menurut posisi vertikal.
- v6.7.3: isian otomatis sertifikat diringkas (catatan hanya bila tanggal berakhir dihitung atau hasil OCR; tanpa nama file / no. registrasi).
- v6.7.3: pembaca sertifikat diperbaiki (format BNSP/LSP, SKTTK, kartu SIO Kemnaker; OCR mengabaikan pita watermark BNSP; tanggal tanpa spasi, "Pada tanggal", "berlaku untuk: N tahun").

## v6.8
- **Commissioning / Re-commissioning unit** (menu *Recom*, `/admin/recom`): daftar unit, status (Berlaku / Segera habis ≤60 hari / Expired / Belum recom / SCRAP / MUTASI / STANDBY / BREAKDOWN), ringkasan per area, temuan deviasi (OPEN/PROGRESS/CLOSED) per unit, dan impor Excel (`/admin/recom/impor`, format *Monitoring Recomisioning*: satu sheet per area, sheet SUMMARY dilewati).
- Masa berlaku default **6 bulan** (asumsi dari "Semester I 2027"); dapat diubah saat impor atau per catatan. Berlaku sampai = tanggal lulus (jika ada) atau tanggal recom + masa berlaku.
- Tabel baru `recom_unit`, `recom_log`, `recom_dev` (dibuat otomatis; atau jalankan `db/migrations/011-recom.sql`). Ekspor Excel tersedia di Pusat Unduhan.
- Sertifikat keahlian: simpan data **tetap berhasil** walau unggah file gagal atau ID file hilang (file yang gagal dilaporkan); unggah file per bagian memakai query `?part=&id=`; kegagalan baca PDF kini menampilkan alasan dan baris isian manual.

## v6.8.1
- **Data & Excel** (`/admin/import`) kini satu halaman bertab dengan satu kunci kata sandi: Data & Excel, Mapping, QR, Checklist, dan Sertifikat (tambah / upload, edit, hapus). Menu Mapping, QR, dan Checklist dihapus dari bilah menu; alamat lama otomatis dialihkan ke tab yang sesuai.
- Halaman **Pengawas** dihapus.
- **Sertifikat**: judul, tombol tambah/upload, kolom NRP, dan kolom Aksi dihilangkan dari halaman Sertifikat. Ditambah kelompok **Permit keahlian** (jenis "Permit keahlian", sebelumnya "Izin internal") dengan ringkasan dan status sendiri. Kolom NRP juga dihapus dari editor, template, dan ekspor Excel (data NRP lama di database tidak dihapus).
- v6.8.2: tombol Lihat / Buka file sertifikat memakai alamat langsung (`file?id=N&view=1`) untuk file sampai 3 MB, tidak lagi lewat blob di tab kosong (sering blank di HP / Safari / aplikasi). Bila isi file di database rusak, muncul pesan jelas untuk upload ulang.
- v6.8.3: file sertifikat tampil langsung di jendela pratinjau aplikasi; permit keahlian otomatis untuk pemegang sertifikat BNSP; tombol impor/tambah/kelola Recom, Kalibrasi, P2H, Uji riksa dipindah ke Data & Excel.
- v6.8.4: Permit keahlian diganti SIO (dicatat sendiri, ditandai bila pemegangnya belum punya sertifikat).
- v6.8.5: kartu SIO internal yang bisa dicetak (8 kartu per A4 atau per orang), nama perusahaan lewat variabel COMPANY_NAME.

## v6.8.6
- Pas foto pemegang diambil otomatis dari file sertifikat/kartu (gambar atau PDF) saat upload di halaman Data & Excel > Sertifikat/SIO, lalu dicetak pada kartu SIO. Kolom `foto_id` dibuat otomatis saat server start.

## v6.8.7
- Cetak kartu SIO kini terbuka sebagai jendela di halaman yang sama (tanpa pindah halaman/tab baru).
- Data & Excel > Sertifikat: tombol "Ambil foto otomatis dari file" untuk sertifikat/SIO lama (PATCH /api/admin/sertifikat).

## v6.8.8
- Mapping: status mengikuti periode tiap unit (Monthly = bulan, Every 3 Months = Jan-Mar / Apr-Jun / Jul-Sep / Okt-Des, Every 6 Months = semester, Yearly = tahun, Weekly = minggu). Inspeksi di mana pun dalam jendela periode = Sudah.
- Sertifikat: tab SIO dihapus, SIO menjadi kolom di tabel sertifikat (dengan tombol Cetak per SIO) dan tombol "Cetak semua kartu SIO aktif".
- Kalibrasi: judul halaman dan tabel Interval dihapus; "Master torque analyzer" menjadi "Master kalibrasi"; peringatan "segera habis" (sisa 30 hari).
- Kalibrasi: upload sertifikat (PDF teks / scan OCR / foto) di Data & Excel membaca tanggal kalibrasi, tanggal kadaluarsa, lembaga, no. sertifikat, lalu mencocokkan ke alat (kode di nama file atau no. seri) atau membuat alat baru. Modal "Kalibrasi" per alat juga mengisi otomatis dari file.

## v6.8.9
- Perbaikan: halaman Mapping (Data & Excel, tab Mapping) gagal dibuka dengan "Application error: a server-side exception". Penyebab: parameter tanggal untuk periode tiap aset tidak selalu dipakai di query hitung jumlah (COUNT), sehingga Postgres menolak query. Sekarang parameter itu selalu dipakai.

## v6.8.10: Excel untuk semua data (ekspor dan impor) di Data & Excel

Ekspor (tab Data & Excel > Pusat unduhan > "Excel per halaman"):
- Dashboard dan Achievement: ringkasan per kategori, per distrik/jenis/detail, per dept (ikut filter periode, distrik, kelompok, jenis).
- Riwayat: status inspeksi per bulan per unit untuk satu tahun (ikut filter).
- Temuan: daftar temuan, peringkat poin, peringkat jenis, unit paling sering, dan riwayat perbaikan.
- P2H: status hari ini, riwayat pengisian, dan temuan P2H.
- Kalibrasi: status alat dan seluruh riwayat kalibrasi.
- Recom: sheet baru Temuan deviasi dan Riwayat recom (di samping Recom unit).
- Uji riksa, Sertifikat, Mapping/QR, Checklist, Riwayat inspeksi: tetap seperti sebelumnya.

Impor (tab Data & Excel > Pusat impor data): tabel ringkas semua data yang bisa diimpor, dengan template.
- Baru: impor Excel alat dan riwayat kalibrasi (alat baru dibuat otomatis, riwayat yang sama tidak digandakan).
- Baru: impor Excel unit P2H (kode, jenis alat, lokasi, keterangan; kode yang sudah aktif dilewati).
- Hasil unduhan Excel Kalibrasi dan P2H bisa langsung diimpor kembali.
- Dashboard, Achievement, Riwayat, dan Temuan dihitung dari data inspeksi sehingga tidak diimpor.
Semua ekspor baru terkunci kata sandi seperti halaman Data & Excel. Tidak ada migrasi database.
