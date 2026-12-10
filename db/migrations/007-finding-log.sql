-- Riwayat perbaikan temuan: progres dan closing (untuk lead time). Aman dijalankan berulang.
-- fid: 'idInspeksi:nomorPoin' untuk temuan dari checklist, atau 'a<idAset>' untuk temuan hasil impor tanpa rincian poin.
CREATE TABLE IF NOT EXISTS finding_log (
  id BIGSERIAL PRIMARY KEY,
  fid TEXT NOT NULL,
  asset_id BIGINT NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  logged_on DATE NOT NULL,
  nrp TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS finding_log_fid_idx ON finding_log (fid, logged_on);
CREATE INDEX IF NOT EXISTS finding_log_asset_idx ON finding_log (asset_id);
CREATE INDEX IF NOT EXISTS finding_log_nrp_idx ON finding_log (nrp);
