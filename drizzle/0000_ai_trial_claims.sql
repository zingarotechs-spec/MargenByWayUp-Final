CREATE TABLE ai_trial_claims (
  account_key TEXT NOT NULL PRIMARY KEY,
  ip_key TEXT NOT NULL UNIQUE,
  claim_id TEXT NOT NULL UNIQUE,
  reserved_until INTEGER,
  used_at INTEGER
);
