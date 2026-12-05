CREATE TABLE IF NOT EXISTS locovend_meta (
  key TEXT PRIMARY KEY,
  revision BIGINT NOT NULL DEFAULT 0 CHECK (revision >= 0)
);

INSERT INTO locovend_meta (key, revision)
VALUES ('primary', 0)
ON CONFLICT (key) DO NOTHING;

CREATE TABLE IF NOT EXISTS admins (
  id TEXT PRIMARY KEY,
  position INTEGER NOT NULL CHECK (position >= 0),
  record JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_logs (
  id TEXT PRIMARY KEY,
  position INTEGER NOT NULL CHECK (position >= 0),
  record JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  position INTEGER NOT NULL CHECK (position >= 0),
  record JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS vendors (
  id TEXT PRIMARY KEY,
  position INTEGER NOT NULL CHECK (position >= 0),
  record JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  position INTEGER NOT NULL CHECK (position >= 0),
  record JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS vendor_applications (
  id TEXT PRIMARY KEY,
  position INTEGER NOT NULL CHECK (position >= 0),
  record JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  position INTEGER NOT NULL CHECK (position >= 0),
  record JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS complaints (
  id TEXT PRIMARY KEY,
  position INTEGER NOT NULL CHECK (position >= 0),
  record JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  position INTEGER NOT NULL CHECK (position >= 0),
  record JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS suggestions (
  id TEXT PRIMARY KEY,
  position INTEGER NOT NULL CHECK (position >= 0),
  record JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS store_ids (
  id TEXT PRIMARY KEY,
  position INTEGER NOT NULL CHECK (position >= 0),
  record JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS deleted_user_emails (
  position INTEGER PRIMARY KEY CHECK (position >= 0),
  email TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS admins_email_idx ON admins ((lower(record ->> 'email')));
CREATE INDEX IF NOT EXISTS users_email_idx ON users ((lower(record ->> 'email')));
CREATE INDEX IF NOT EXISTS vendors_owner_email_idx ON vendors ((lower(record ->> 'email')));
CREATE INDEX IF NOT EXISTS vendor_applications_status_idx ON vendor_applications ((record ->> 'status'));
CREATE INDEX IF NOT EXISTS products_vendor_id_idx ON products ((record ->> 'vendorId'));
CREATE INDEX IF NOT EXISTS orders_status_idx ON orders ((record ->> 'status'));
CREATE INDEX IF NOT EXISTS store_ids_code_idx ON store_ids ((record ->> 'code'));
