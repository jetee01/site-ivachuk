CREATE TABLE IF NOT EXISTS account_access(
 owner TEXT PRIMARY KEY, login TEXT NOT NULL, signed_at INTEGER
);
CREATE TABLE IF NOT EXISTS site_presence(
 sid TEXT PRIMARY KEY REFERENCES sessions(id) ON DELETE CASCADE,
 owner TEXT NOT NULL, seen_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS presence_recent ON site_presence(seen_at,owner);
CREATE INDEX IF NOT EXISTS access_recent ON account_access(signed_at DESC);
