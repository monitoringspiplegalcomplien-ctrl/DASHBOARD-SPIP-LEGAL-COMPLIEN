-- Modul Data Kalibrasi alat ukur. Aman dijalankan berulang.
CREATE TABLE IF NOT EXISTS kalibrasi_file (
  id BIGSERIAL PRIMARY KEY,
  filename TEXT NOT NULL,
  mime TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  data BYTEA NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS kalibrasi_alat (
  id BIGSERIAL PRIMARY KEY,
  kode TEXT NOT NULL,
  jenis_key TEXT NOT NULL,
  merk TEXT NOT NULL DEFAULT '',
  no_seri TEXT NOT NULL DEFAULT '',
  lokasi TEXT NOT NULL DEFAULT '',
  keterangan TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS kalibrasi_alat_kode_uniq ON kalibrasi_alat (lower(kode)) WHERE is_active;
CREATE TABLE IF NOT EXISTS kalibrasi_log (
  id BIGSERIAL PRIMARY KEY,
  alat_id BIGINT NOT NULL REFERENCES kalibrasi_alat(id) ON DELETE CASCADE,
  tgl_kalibrasi DATE NOT NULL,
  berlaku_sampai DATE NOT NULL,
  lembaga TEXT NOT NULL DEFAULT '',
  no_sertifikat TEXT NOT NULL DEFAULT '',
  catatan TEXT NOT NULL DEFAULT '',
  file_id BIGINT REFERENCES kalibrasi_file(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS kalibrasi_log_alat_idx ON kalibrasi_log (alat_id, berlaku_sampai DESC);
