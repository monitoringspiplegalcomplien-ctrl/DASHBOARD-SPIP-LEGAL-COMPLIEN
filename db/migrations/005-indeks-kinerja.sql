-- Indeks untuk mempercepat dashboard, riwayat, dan temuan.
CREATE INDEX IF NOT EXISTS inspections_kind_date_idx ON inspections (kind, inspected_on);
CREATE INDEX IF NOT EXISTS inspections_asset_kind_idx ON inspections (asset_id, kind, inspected_on DESC);
