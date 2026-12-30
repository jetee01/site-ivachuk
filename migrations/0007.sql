CREATE TABLE IF NOT EXISTS profiles5(uid TEXT PRIMARY KEY,login TEXT NOT NULL,bio TEXT DEFAULT '',color TEXT DEFAULT '#df142e',visible INTEGER DEFAULT 1,earned INTEGER DEFAULT 0,balance INTEGER DEFAULT 0 CHECK(balance>=0),minute INTEGER DEFAULT -1);
CREATE TABLE IF NOT EXISTS rewards5(id INTEGER PRIMARY KEY,title TEXT NOT NULL,cost INTEGER CHECK(cost>0),active INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS orders5(id INTEGER PRIMARY KEY,uid TEXT,login TEXT,title TEXT,cost INTEGER,stamp INTEGER,status TEXT DEFAULT 'Pendente',handled TEXT,request TEXT UNIQUE);
CREATE INDEX IF NOT EXISTS orders5user ON orders5(uid,id);
CREATE TRIGGER IF NOT EXISTS debit5 AFTER INSERT ON orders5 BEGIN
 UPDATE profiles5 SET balance=balance-NEW.cost WHERE uid=NEW.uid;
END;
CREATE TRIGGER IF NOT EXISTS refund5 AFTER UPDATE OF status ON orders5 WHEN OLD.status='Pendente' AND NEW.status='Cancelado' BEGIN
 UPDATE profiles5 SET balance=balance+OLD.cost WHERE uid=NEW.uid;
END;
CREATE TABLE IF NOT EXISTS roles5(uid TEXT PRIMARY KEY,login TEXT,title TEXT,rights TEXT);
CREATE TABLE IF NOT EXISTS lives5(start TEXT PRIMARY KEY,title TEXT,game TEXT,seen INTEGER,peak INTEGER,ended INTEGER);
CREATE TABLE IF NOT EXISTS totals5(start TEXT,command TEXT,hits INTEGER DEFAULT 0,n INTEGER DEFAULT 0,PRIMARY KEY(start,command));
CREATE TABLE IF NOT EXISTS obs5(id INTEGER PRIMARY KEY,token TEXT,message TEXT,stamp INTEGER);
INSERT OR IGNORE INTO obs5 VALUES(1,lower(hex(randomblob(32))),'',0);
CREATE VIEW IF NOT EXISTS current5 AS SELECT start FROM lives5 WHERE ended IS NULL AND seen>unixepoch()*1000-180000 ORDER BY start DESC LIMIT 1;
CREATE TRIGGER IF NOT EXISTS totals5update AFTER INSERT ON bot_hits BEGIN
 INSERT INTO totals5(start,command,hits,n)
 SELECT c.start,l.name,1-NEW.reset,NEW.n FROM current5 c JOIN latest l ON l.uid=NEW.uid WHERE l.state=1 AND l.chat IS NOT NULL
 ON CONFLICT(start,command) DO UPDATE SET hits=hits+excluded.hits,n=excluded.n;
END;
