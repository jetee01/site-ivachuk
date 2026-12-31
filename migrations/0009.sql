CREATE TABLE IF NOT EXISTS markers7 (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 start TEXT NOT NULL REFERENCES lives5(start),
 seconds INTEGER NOT NULL CHECK(seconds >= 0),
 label TEXT NOT NULL,
 uid TEXT NOT NULL,
 actor TEXT NOT NULL,
 request TEXT UNIQUE NOT NULL
);
CREATE INDEX IF NOT EXISTS markers7_live ON markers7(start,seconds);
DELETE FROM grant6 WHERE service='spotify';
