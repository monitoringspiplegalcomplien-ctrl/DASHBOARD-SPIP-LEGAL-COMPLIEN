-- Modul P2H (Pemeriksaan dan Perawatan Harian). Aman dijalankan berulang.
CREATE TABLE IF NOT EXISTS p2h_unit (
  id BIGSERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE DEFAULT substr(replace(gen_random_uuid()::text, '-', ''), 1, 12),
  kode TEXT NOT NULL,
  tpl_key TEXT NOT NULL,
  lokasi TEXT NOT NULL DEFAULT '',
  keterangan TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS p2h_unit_kode_uniq ON p2h_unit (lower(kode)) WHERE is_active;

CREATE TABLE IF NOT EXISTS p2h_log (
  id BIGSERIAL PRIMARY KEY,
  unit_id BIGINT NOT NULL REFERENCES p2h_unit(id) ON DELETE CASCADE,
  tanggal DATE NOT NULL,
  shift TEXT NOT NULL DEFAULT '',
  nrp TEXT NOT NULL,
  nama TEXT NOT NULL,
  meter TEXT NOT NULL DEFAULT '',
  tpl_key TEXT NOT NULL,
  status TEXT NOT NULL,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  catatan TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS p2h_log_unit_idx ON p2h_log (unit_id, tanggal DESC);
CREATE INDEX IF NOT EXISTS p2h_log_tgl_idx ON p2h_log (tanggal);

-- Riwayat perbaikan temuan P2H. fid = 'idP2H:nomorPoin'.
CREATE TABLE IF NOT EXISTS p2h_finding_log (
  id BIGSERIAL PRIMARY KEY,
  fid TEXT NOT NULL,
  unit_id BIGINT NOT NULL REFERENCES p2h_unit(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  logged_on DATE NOT NULL,
  nrp TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS p2h_finding_log_fid_idx ON p2h_finding_log (fid, logged_on);
