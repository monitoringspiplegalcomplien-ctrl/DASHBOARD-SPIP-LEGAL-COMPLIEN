-- Pas foto pemegang sertifikat / SIO (diambil otomatis dari file). Aman dijalankan berulang.
ALTER TABLE sertifikat_ahli ADD COLUMN IF NOT EXISTS foto_id BIGINT REFERENCES sertifikat_file(id) ON DELETE SET NULL;
