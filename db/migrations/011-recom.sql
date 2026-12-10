-- Modul Commissioning / Re-commissioning unit. Aman dijalankan berulang.
CREATE TABLE IF NOT EXISTS recom_unit (
  id BIGSERIAL PRIMARY KEY,
  kode TEXT NOT NULL,
  merk TEXT NOT NULL DEFAULT '',
  perusahaan TEXT NOT NULL DEFAULT '',
  area TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS recom_unit_kode_uniq ON recom_unit (upper(kode));
CREATE TABLE IF NOT EXISTS recom_log (
  id BIGSERIAL PRIMARY KEY,
  unit_id BIGINT NOT NULL REFERENCES recom_unit(id) ON DELETE CASCADE,
  tipe TEXT NOT NULL DEFAULT 'recommissioning',
  periode TEXT NOT NULL DEFAULT '',
  tgl_recom DATE,
  tgl_lulus DATE,
  berlaku_sampai DATE,
  status_recom TEXT NOT NULL DEFAULT 'Belum Recom',
  hm NUMERIC,
  e_drive DATE,
  keterangan TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS recom_log_uniq ON recom_log (unit_id, tipe, periode);
CREATE INDEX IF NOT EXISTS recom_log_exp_idx ON recom_log (berlaku_sampai);
CREATE TABLE IF NOT EXISTS recom_dev (
  id BIGSERIAL PRIMARY KEY,
  log_id BIGINT NOT NULL REFERENCES recom_log(id) ON DELETE CASCADE,
  deviasi TEXT NOT NULL,
  kode_bahaya TEXT NOT NULL DEFAULT '',
  pic TEXT NOT NULL DEFAULT '',
  follow_up TEXT NOT NULL DEFAULT 'OPEN'
);
CREATE INDEX IF NOT EXISTS recom_dev_log_idx ON recom_dev (log_id);
