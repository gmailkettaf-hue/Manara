PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS artisan_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  bio TEXT,
  commune TEXT NOT NULL,
  latitude REAL,
  longitude REAL,
  years_experience INTEGER NOT NULL DEFAULT 0 CHECK (years_experience BETWEEN 0 AND 60),
  is_available INTEGER NOT NULL DEFAULT 1 CHECK (is_available IN (0,1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  CHECK ((latitude IS NULL AND longitude IS NULL) OR
    (latitude IS NOT NULL AND longitude IS NOT NULL AND latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180))
);
CREATE INDEX IF NOT EXISTS idx_artisans_commune_available ON artisan_profiles(commune, is_available);
CREATE TABLE IF NOT EXISTS artisan_service_offerings (
  id TEXT PRIMARY KEY,
  artisan_id TEXT NOT NULL REFERENCES artisan_profiles(user_id) ON DELETE CASCADE,
  category_id TEXT NOT NULL REFERENCES service_categories(id),
  item_id TEXT REFERENCES service_items(id),
  title TEXT NOT NULL,
  description TEXT,
  price_min INTEGER,
  price_max INTEGER,
  price_type TEXT NOT NULL DEFAULT 'quote' CHECK (price_type IN ('fixed','starting_at','quote')),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  CHECK (price_min IS NULL OR price_min >= 0),
  CHECK (price_max IS NULL OR price_max >= price_min)
);
CREATE INDEX IF NOT EXISTS idx_artisan_offerings_owner ON artisan_service_offerings(artisan_id, is_active, created_at);
CREATE INDEX IF NOT EXISTS idx_artisan_offerings_category ON artisan_service_offerings(category_id, is_active);