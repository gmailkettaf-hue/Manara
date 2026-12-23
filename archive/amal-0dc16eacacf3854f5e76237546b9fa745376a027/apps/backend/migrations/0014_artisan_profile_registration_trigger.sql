-- Create the artisan-owned profile when the accounts module assigns the artisan role.
-- Keeping this invariant in the schema avoids cross-module table writes from accounts code.
PRAGMA foreign_keys = ON;

CREATE TRIGGER IF NOT EXISTS trg_user_roles_create_artisan_profile
AFTER INSERT ON user_roles
WHEN NEW.role = 'artisan'
BEGIN
  INSERT OR IGNORE INTO artisan_profiles (
    user_id, display_name, commune, created_at, updated_at
  )
  SELECT
    users.id, users.display_name, 'غير محدد', users.created_at, NEW.assigned_at
  FROM users
  WHERE users.id = NEW.user_id;
END;

-- Backfill any existing artisan accounts that predate this invariant.
INSERT OR IGNORE INTO artisan_profiles (
  user_id, display_name, commune, created_at, updated_at
)
SELECT
  users.id, users.display_name, 'غير محدد', users.created_at, users.updated_at
FROM users
INNER JOIN user_roles ON user_roles.user_id = users.id
WHERE user_roles.role = 'artisan';
