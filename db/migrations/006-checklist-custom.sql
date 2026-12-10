-- Checklist yang diubah / ditambah lewat aplikasi (mode edit). Aman dijalankan berulang.
CREATE TABLE IF NOT EXISTS checklist_custom (
  k TEXT PRIMARY KEY,
  n TEXT NOT NULL,
  ref TEXT NOT NULL DEFAULT '',
  q JSONB NOT NULL DEFAULT '[]',
  kw TEXT NOT NULL DEFAULT '',
  hidden BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
