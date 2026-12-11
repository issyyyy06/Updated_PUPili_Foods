-- =========================================================================
-- PUPili Foods — Supabase PostgreSQL Pictures Migration (Up to 10 Photos)
-- Note: api/_db.js runs these migrations automatically on API requests,
--       but you can also execute this directly in the Supabase SQL Editor.
-- =========================================================================

ALTER TABLE stalls
  ADD COLUMN IF NOT EXISTS image_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS images_json TEXT NOT NULL DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

ALTER TABLE foods
  ADD COLUMN IF NOT EXISTS is_available SMALLINT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS image_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS images_json TEXT NOT NULL DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

