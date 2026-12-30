CREATE TABLE IF NOT EXISTS robot (
 id INTEGER PRIMARY KEY CHECK(id=1), broadcaster TEXT, sender TEXT, login TEXT, granted INTEGER DEFAULT 0,
 secret TEXT, sub TEXT, status TEXT DEFAULT 'aguardando', enabled INTEGER DEFAULT 0, report TEXT DEFAULT '', stamp INTEGER
);
INSERT OR IGNORE INTO robot(id) VALUES(1);
CREATE TABLE IF NOT EXISTS bot_hits (msg TEXT PRIMARY KEY,uid TEXT NOT NULL,stamp INTEGER NOT NULL,n INTEGER NOT NULL,reset INTEGER DEFAULT 0);
CREATE INDEX IF NOT EXISTS bot_times ON bot_hits(stamp);
CREATE INDEX IF NOT EXISTS bot_recent ON bot_hits(uid,stamp DESC);
ALTER TABLE edits ADD COLUMN chat TEXT;
CREATE VIEW IF NOT EXISTS chat_rules AS SELECT e.id,e.uid,e.name,e.state,e.chat,(SELECT n FROM bot_hits h WHERE h.uid=e.uid ORDER BY stamp DESC,h.rowid DESC LIMIT 1) AS n FROM latest e;
