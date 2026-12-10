-- Riwayat uji riksa / sertifikasi peralatan (suket Disnakertrans, sertifikat PJK3). Aman dijalankan berulang.
-- Aplikasi juga menjalankan perintah ini otomatis saat server mulai (instrumentation.js).
CREATE TABLE IF NOT EXISTS uji_riksa (
  id BIGSERIAL PRIMARY KEY,
  unit_key TEXT NOT NULL,
  asset_id BIGINT REFERENCES assets(id) ON DELETE SET NULL,
  kode_unit TEXT NOT NULL DEFAULT '',
  jenis_alat TEXT NOT NULL DEFAULT '',
  merk_type TEXT NOT NULL DEFAULT '',
  no_seri TEXT NOT NULL DEFAULT '',
  kapasitas TEXT NOT NULL DEFAULT '',
  lokasi TEXT NOT NULL DEFAULT '',
  no_surat TEXT NOT NULL DEFAULT '',
  jenis_pemeriksaan TEXT NOT NULL DEFAULT '',
  tanggal_uji DATE,
  berlaku_sampai DATE NOT NULL,
  penerbit TEXT NOT NULL DEFAULT '',
  catatan TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uji_riksa_uniq ON uji_riksa (unit_key, berlaku_sampai);
CREATE INDEX IF NOT EXISTS uji_riksa_asset_idx ON uji_riksa (asset_id);
CREATE INDEX IF NOT EXISTS uji_riksa_exp_idx ON uji_riksa (berlaku_sampai);
