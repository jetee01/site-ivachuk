CREATE TABLE IF NOT EXISTS events4(id INTEGER PRIMARY KEY,stamp INTEGER,actor TEXT,detail TEXT);
CREATE TABLE IF NOT EXISTS usage4(msg TEXT PRIMARY KEY,stamp INTEGER,actor TEXT,command TEXT);
CREATE INDEX IF NOT EXISTS usage_time ON usage4(stamp);
CREATE TABLE IF NOT EXISTS timers4(id INTEGER PRIMARY KEY AUTOINCREMENT,body TEXT,minutes INTEGER,enabled INTEGER,last INTEGER);
CREATE TABLE IF NOT EXISTS draws4(id INTEGER PRIMARY KEY AUTOINCREMENT,title TEXT,word TEXT,opened INTEGER,winner TEXT);
CREATE UNIQUE INDEX IF NOT EXISTS one_draw ON draws4((1)) WHERE winner IS NULL;
CREATE TABLE IF NOT EXISTS entries4(draw INTEGER,uid TEXT,login TEXT,PRIMARY KEY(draw,uid));
CREATE TABLE IF NOT EXISTS clock4(id INTEGER PRIMARY KEY,stamp INTEGER,stream TEXT);
INSERT OR IGNORE INTO clock4 VALUES(1,0,'');
CREATE TRIGGER IF NOT EXISTS idea_notice AFTER INSERT ON ideas BEGIN
 INSERT INTO events4(stamp,actor,detail) VALUES(NEW.stamp,'Comunidade','Sugestão '||NEW.name);
END;
CREATE TRIGGER IF NOT EXISTS edit_notice AFTER INSERT ON edits BEGIN
 INSERT INTO events4(stamp,actor,detail) VALUES(NEW.at_ms,NEW.actor,CASE WHEN NEW.state=-1 THEN 'Removeu ' WHEN NEW.prev=0 THEN 'Criou ' ELSE 'Editou ' END||NEW.name);
END;
CREATE VIEW IF NOT EXISTS names4 AS SELECT id,name AS word FROM latest WHERE state>=0 UNION ALL SELECT l.id,j.value FROM latest l,json_each(l.chat,'$.aliases') j WHERE l.state>=0;
CREATE TRIGGER IF NOT EXISTS unique_names4 AFTER INSERT ON edits WHEN NEW.state>=0 BEGIN
 SELECT RAISE(ABORT,'unique alias') WHERE EXISTS(SELECT 1 FROM names4 a JOIN names4 b ON a.word=b.word AND a.id<>b.id WHERE a.id=NEW.id);
END;
CREATE TRIGGER IF NOT EXISTS revoked_notice AFTER UPDATE OF status ON robot WHEN NEW.status='revogado' BEGIN
 INSERT INTO events4(stamp,actor,detail) VALUES(unixepoch()*1000,'Twitch','Autorização revogada. Confira a conexão do bot.');
END;
