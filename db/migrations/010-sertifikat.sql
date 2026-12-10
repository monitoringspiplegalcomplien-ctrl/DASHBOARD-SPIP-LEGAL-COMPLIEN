-- Modul Sertifikat Keahlian personel. Aman dijalankan berulang.
CREATE TABLE IF NOT EXISTS sertifikat_file (
  id BIGSERIAL PRIMARY KEY,
  filename TEXT NOT NULL,
  mime TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  data BYTEA NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sertifikat_ahli (
  id BIGSERIAL PRIMARY KEY,
  person_key TEXT NOT NULL,
  nama TEXT NOT NULL,
  nrp TEXT NOT NULL DEFAULT '',
  jabatan TEXT NOT NULL DEFAULT '',
  jenis_key TEXT NOT NULL,
  bidang TEXT NOT NULL DEFAULT '',
  no_sertifikat TEXT NOT NULL DEFAULT '',
  penerbit TEXT NOT NULL DEFAULT '',
  tgl_terbit DATE,
  berlaku_sampai DATE NOT NULL,
  catatan TEXT NOT NULL DEFAULT '',
  file_id BIGINT REFERENCES sertifikat_file(id) ON DELETE SET NULL,
  file_page INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS sertifikat_ahli_uniq ON sertifikat_ahli (person_key, jenis_key, bidang, berlaku_sampai);
CREATE INDEX IF NOT EXISTS sertifikat_ahli_exp_idx ON sertifikat_ahli (berlaku_sampai);
