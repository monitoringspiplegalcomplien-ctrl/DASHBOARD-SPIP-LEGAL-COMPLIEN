// Dijalankan sekali saat server Next.js mulai. Memastikan kolom baru ada di database lama,
// sehingga pembaruan aplikasi tidak gagal bila migrasi SQL lupa dijalankan.
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || !process.env.DATABASE_URL) return;
  try {
    const { neon } = await import('@neondatabase/serverless');
    const sql = neon(process.env.DATABASE_URL);
    await sql.query("ALTER TABLE assets ADD COLUMN IF NOT EXISTS kode_aset TEXT NOT NULL DEFAULT ''");
    await sql.query('CREATE INDEX IF NOT EXISTS assets_kode_idx ON assets (kode_aset)');
    await sql.query(`CREATE TABLE IF NOT EXISTS uji_riksa (
      id BIGSERIAL PRIMARY KEY, unit_key TEXT NOT NULL,
      asset_id BIGINT REFERENCES assets(id) ON DELETE SET NULL,
      kode_unit TEXT NOT NULL DEFAULT '', jenis_alat TEXT NOT NULL DEFAULT '', merk_type TEXT NOT NULL DEFAULT '',
      no_seri TEXT NOT NULL DEFAULT '', kapasitas TEXT NOT NULL DEFAULT '', lokasi TEXT NOT NULL DEFAULT '',
      no_surat TEXT NOT NULL DEFAULT '', jenis_pemeriksaan TEXT NOT NULL DEFAULT '',
      tanggal_uji DATE, berlaku_sampai DATE NOT NULL, penerbit TEXT NOT NULL DEFAULT '', catatan TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
    await sql.query('CREATE UNIQUE INDEX IF NOT EXISTS uji_riksa_uniq ON uji_riksa (unit_key, berlaku_sampai)');
    await sql.query('CREATE INDEX IF NOT EXISTS uji_riksa_asset_idx ON uji_riksa (asset_id)');
    await sql.query('CREATE INDEX IF NOT EXISTS uji_riksa_exp_idx ON uji_riksa (berlaku_sampai)');
    await sql.query('CREATE TABLE IF NOT EXISTS uji_riksa_file (id BIGSERIAL PRIMARY KEY, filename TEXT NOT NULL, size_bytes INTEGER NOT NULL, data BYTEA NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())');
    await sql.query('ALTER TABLE uji_riksa ADD COLUMN IF NOT EXISTS file_id BIGINT REFERENCES uji_riksa_file(id) ON DELETE SET NULL');
    await sql.query('ALTER TABLE uji_riksa ADD COLUMN IF NOT EXISTS file_page INTEGER');
    await sql.query(`CREATE TABLE IF NOT EXISTS checklist_custom (
      k TEXT PRIMARY KEY, n TEXT NOT NULL, ref TEXT NOT NULL DEFAULT '', q JSONB NOT NULL DEFAULT '[]', kw TEXT NOT NULL DEFAULT '',
      hidden BOOLEAN NOT NULL DEFAULT false, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
    await sql.query(`CREATE TABLE IF NOT EXISTS finding_log (
      id BIGSERIAL PRIMARY KEY, fid TEXT NOT NULL, asset_id BIGINT NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
      status TEXT NOT NULL, logged_on DATE NOT NULL, nrp TEXT NOT NULL DEFAULT '', name TEXT NOT NULL DEFAULT '',
      note TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
    await sql.query('CREATE INDEX IF NOT EXISTS finding_log_fid_idx ON finding_log (fid, logged_on)');
    await sql.query('CREATE INDEX IF NOT EXISTS finding_log_asset_idx ON finding_log (asset_id)');
    await sql.query('CREATE INDEX IF NOT EXISTS finding_log_nrp_idx ON finding_log (nrp)');
    // Modul P2H (pemeriksaan harian operator).
    await sql.query(`CREATE TABLE IF NOT EXISTS p2h_unit (
      id BIGSERIAL PRIMARY KEY, slug TEXT NOT NULL UNIQUE DEFAULT substr(replace(gen_random_uuid()::text, '-', ''), 1, 12),
      kode TEXT NOT NULL, tpl_key TEXT NOT NULL, lokasi TEXT NOT NULL DEFAULT '', keterangan TEXT NOT NULL DEFAULT '',
      is_active BOOLEAN NOT NULL DEFAULT true, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
    await sql.query('CREATE UNIQUE INDEX IF NOT EXISTS p2h_unit_kode_uniq ON p2h_unit (lower(kode)) WHERE is_active');
    await sql.query(`CREATE TABLE IF NOT EXISTS p2h_log (
      id BIGSERIAL PRIMARY KEY, unit_id BIGINT NOT NULL REFERENCES p2h_unit(id) ON DELETE CASCADE,
      tanggal DATE NOT NULL, shift TEXT NOT NULL DEFAULT '', nrp TEXT NOT NULL, nama TEXT NOT NULL,
      meter TEXT NOT NULL DEFAULT '', tpl_key TEXT NOT NULL, status TEXT NOT NULL,
      items JSONB NOT NULL DEFAULT '[]'::jsonb, catatan TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
    await sql.query('CREATE INDEX IF NOT EXISTS p2h_log_unit_idx ON p2h_log (unit_id, tanggal DESC)');
    await sql.query('CREATE INDEX IF NOT EXISTS p2h_log_tgl_idx ON p2h_log (tanggal)');
    await sql.query(`CREATE TABLE IF NOT EXISTS p2h_finding_log (
      id BIGSERIAL PRIMARY KEY, fid TEXT NOT NULL, unit_id BIGINT NOT NULL REFERENCES p2h_unit(id) ON DELETE CASCADE,
      status TEXT NOT NULL, logged_on DATE NOT NULL, nrp TEXT NOT NULL DEFAULT '', name TEXT NOT NULL DEFAULT '',
      note TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
    await sql.query('CREATE INDEX IF NOT EXISTS p2h_finding_log_fid_idx ON p2h_finding_log (fid, logged_on)');
    // Modul Data Kalibrasi alat ukur.
    await sql.query(`CREATE TABLE IF NOT EXISTS kalibrasi_file (
      id BIGSERIAL PRIMARY KEY, filename TEXT NOT NULL, mime TEXT NOT NULL, size_bytes INTEGER NOT NULL,
      data BYTEA NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
    await sql.query(`CREATE TABLE IF NOT EXISTS kalibrasi_alat (
      id BIGSERIAL PRIMARY KEY, kode TEXT NOT NULL, jenis_key TEXT NOT NULL, merk TEXT NOT NULL DEFAULT '',
      no_seri TEXT NOT NULL DEFAULT '', lokasi TEXT NOT NULL DEFAULT '', keterangan TEXT NOT NULL DEFAULT '',
      is_active BOOLEAN NOT NULL DEFAULT true, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
    await sql.query('CREATE UNIQUE INDEX IF NOT EXISTS kalibrasi_alat_kode_uniq ON kalibrasi_alat (lower(kode)) WHERE is_active');
    await sql.query(`CREATE TABLE IF NOT EXISTS kalibrasi_log (
      id BIGSERIAL PRIMARY KEY, alat_id BIGINT NOT NULL REFERENCES kalibrasi_alat(id) ON DELETE CASCADE,
      tgl_kalibrasi DATE NOT NULL, berlaku_sampai DATE NOT NULL, lembaga TEXT NOT NULL DEFAULT '',
      no_sertifikat TEXT NOT NULL DEFAULT '', catatan TEXT NOT NULL DEFAULT '',
      file_id BIGINT REFERENCES kalibrasi_file(id) ON DELETE SET NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
    await sql.query('CREATE INDEX IF NOT EXISTS kalibrasi_log_alat_idx ON kalibrasi_log (alat_id, berlaku_sampai DESC)');
    await sql.query('CREATE TABLE IF NOT EXISTS sertifikat_file (id BIGSERIAL PRIMARY KEY, filename TEXT NOT NULL, mime TEXT NOT NULL, size_bytes INTEGER NOT NULL, data BYTEA NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())');
    await sql.query(`CREATE TABLE IF NOT EXISTS sertifikat_ahli (
      id BIGSERIAL PRIMARY KEY, person_key TEXT NOT NULL, nama TEXT NOT NULL, nrp TEXT NOT NULL DEFAULT '', jabatan TEXT NOT NULL DEFAULT '',
      jenis_key TEXT NOT NULL, bidang TEXT NOT NULL DEFAULT '', no_sertifikat TEXT NOT NULL DEFAULT '', penerbit TEXT NOT NULL DEFAULT '',
      tgl_terbit DATE, berlaku_sampai DATE NOT NULL, catatan TEXT NOT NULL DEFAULT '',
      file_id BIGINT REFERENCES sertifikat_file(id) ON DELETE SET NULL, file_page INTEGER,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
    await sql.query('ALTER TABLE sertifikat_ahli ADD COLUMN IF NOT EXISTS foto_id BIGINT REFERENCES sertifikat_file(id) ON DELETE SET NULL');
    await sql.query('CREATE UNIQUE INDEX IF NOT EXISTS sertifikat_ahli_uniq ON sertifikat_ahli (person_key, jenis_key, bidang, berlaku_sampai)');
    await sql.query('CREATE INDEX IF NOT EXISTS sertifikat_ahli_exp_idx ON sertifikat_ahli (berlaku_sampai)');
    await sql.query("CREATE TABLE IF NOT EXISTS recom_unit (id BIGSERIAL PRIMARY KEY, kode TEXT NOT NULL, merk TEXT NOT NULL DEFAULT '', perusahaan TEXT NOT NULL DEFAULT '', area TEXT NOT NULL DEFAULT '', is_active BOOLEAN NOT NULL DEFAULT true, created_at TIMESTAMPTZ NOT NULL DEFAULT now())");
    await sql.query('CREATE UNIQUE INDEX IF NOT EXISTS recom_unit_kode_uniq ON recom_unit (upper(kode))');
    await sql.query(`CREATE TABLE IF NOT EXISTS recom_log (
      id BIGSERIAL PRIMARY KEY, unit_id BIGINT NOT NULL REFERENCES recom_unit(id) ON DELETE CASCADE, tipe TEXT NOT NULL DEFAULT 'recommissioning',
      periode TEXT NOT NULL DEFAULT '', tgl_recom DATE, tgl_lulus DATE, berlaku_sampai DATE, status_recom TEXT NOT NULL DEFAULT 'Belum Recom',
      hm NUMERIC, e_drive DATE, keterangan TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
    await sql.query('CREATE UNIQUE INDEX IF NOT EXISTS recom_log_uniq ON recom_log (unit_id, tipe, periode)');
    await sql.query('CREATE INDEX IF NOT EXISTS recom_log_exp_idx ON recom_log (berlaku_sampai)');
    await sql.query(`CREATE TABLE IF NOT EXISTS recom_dev (
      id BIGSERIAL PRIMARY KEY, log_id BIGINT NOT NULL REFERENCES recom_log(id) ON DELETE CASCADE, deviasi TEXT NOT NULL,
      kode_bahaya TEXT NOT NULL DEFAULT '', pic TEXT NOT NULL DEFAULT '', follow_up TEXT NOT NULL DEFAULT 'OPEN')`);
    await sql.query('CREATE INDEX IF NOT EXISTS recom_dev_log_idx ON recom_dev (log_id)');
    // Indeks untuk mempercepat dashboard, riwayat, dan temuan.
    await sql.query('CREATE INDEX IF NOT EXISTS inspections_kind_date_idx ON inspections (kind, inspected_on)');
    await sql.query('CREATE INDEX IF NOT EXISTS inspections_asset_kind_idx ON inspections (asset_id, kind, inspected_on DESC)');
  } catch (e) {
    console.error('Migrasi otomatis gagal (jalankan db/migrations/002 dan 003 manual):', e && e.message);
  }
}
