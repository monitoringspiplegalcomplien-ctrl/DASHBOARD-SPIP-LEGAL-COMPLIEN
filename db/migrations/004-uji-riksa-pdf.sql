-- Lampiran PDF sertifikat uji riksa. Aman dijalankan berulang.
CREATE TABLE IF NOT EXISTS uji_riksa_file (
  id BIGSERIAL PRIMARY KEY,
  filename TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  data BYTEA NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE uji_riksa ADD COLUMN IF NOT EXISTS file_id BIGINT REFERENCES uji_riksa_file(id) ON DELETE SET NULL;
ALTER TABLE uji_riksa ADD COLUMN IF NOT EXISTS file_page INTEGER;
