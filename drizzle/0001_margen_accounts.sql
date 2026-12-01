CREATE TABLE margen_accounts (
  id TEXT NOT NULL PRIMARY KEY,
  sites_user_id TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL
);
