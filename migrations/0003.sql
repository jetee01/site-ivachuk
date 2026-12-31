CREATE TABLE IF NOT EXISTS tags(id INTEGER PRIMARY KEY AUTOINCREMENT,label TEXT NOT NULL UNIQUE COLLATE NOCASE,color TEXT,icon INTEGER);
CREATE TABLE IF NOT EXISTS edits(id INTEGER PRIMARY KEY AUTOINCREMENT,uid TEXT NOT NULL,prev INTEGER NOT NULL,name TEXT NOT NULL,tag INTEGER NOT NULL,label TEXT NOT NULL,description TEXT,example TEXT,state INTEGER,actor TEXT,avatar TEXT,at_ms INTEGER,idea INTEGER UNIQUE,UNIQUE(uid,prev));
CREATE INDEX IF NOT EXISTS edit_order ON edits(uid,id);
CREATE TABLE IF NOT EXISTS metrics(day INTEGER,k TEXT,n INTEGER,PRIMARY KEY(day,k));
CREATE TABLE IF NOT EXISTS stars(owner TEXT,uid TEXT,PRIMARY KEY(owner,uid));
CREATE TABLE IF NOT EXISTS members(owner TEXT PRIMARY KEY,since INTEGER);
CREATE TABLE IF NOT EXISTS ideas(id INTEGER PRIMARY KEY AUTOINCREMENT,owner TEXT,name TEXT,detail TEXT,rejected INTEGER DEFAULT 0,stamp INTEGER);
CREATE TABLE IF NOT EXISTS votes(owner TEXT,idea INTEGER,PRIMARY KEY(owner,idea));
CREATE TABLE IF NOT EXISTS design(id INTEGER PRIMARY KEY,body TEXT);
INSERT OR IGNORE INTO tags(label,color,icon) SELECT * FROM (VALUES ('Interação','#ff5365',0),('Jogos e sorteios','#ff967e',1),('Canal e informações','#ffb5b8',2),('Redes e comunidade','#f08188',3),('Setup e jogos','#ffb296',4),('Música','#ff8a9d',5)) WHERE NOT EXISTS(SELECT 1 FROM edits);
INSERT OR IGNORE INTO tags(label,color,icon) SELECT DISTINCT category,'#ff5365',0 FROM commands WHERE NOT EXISTS(SELECT 1 FROM edits);
CREATE VIEW IF NOT EXISTS latest AS SELECT * FROM edits e WHERE id=(SELECT MAX(id) FROM edits WHERE uid=e.uid);
CREATE VIEW IF NOT EXISTS inventory AS SELECT e.id,e.uid,e.name,t.label AS category,e.tag,e.description,e.example,e.state,'Everyone' AS permission,(SELECT MIN(at_ms) FROM edits WHERE uid=e.uid) AS born,COALESCE((SELECT SUM(n) FROM metrics WHERE k=e.uid),0) AS copies FROM latest e LEFT JOIN tags t ON t.id=e.tag;
CREATE VIEW IF NOT EXISTS timeline AS SELECT e.id+1000000000 AS id,e.id AS revision,e.uid,e.at_ms,e.actor,e.avatar,CASE WHEN e.state=-1 THEN 'DELETE' WHEN p.id IS NULL OR p.state=-1 THEN 'POST' ELSE 'PATCH' END AS action,e.name,e.label AS category,p.name AS old_name,p.label AS old_category,e.state,p.state AS old_state FROM edits e LEFT JOIN edits p ON p.id=e.prev WHERE e.at_ms>0 UNION ALL SELECT id,NULL,NULL,at_ms,actor,avatar,action,name,category,old_name,old_category,NULL,NULL FROM command_history;
CREATE VIEW IF NOT EXISTS pending AS SELECT id,name,detail,owner,stamp,(SELECT COUNT(*) FROM votes WHERE idea=i.id) AS score FROM ideas i WHERE rejected=0 AND NOT EXISTS(SELECT 1 FROM edits WHERE idea=i.id);
CREATE INDEX IF NOT EXISTS copies_lookup ON metrics(k);
INSERT OR IGNORE INTO edits(uid,prev,name,tag,label,description,example,state,actor,avatar,at_ms) SELECT 'seed:'||name,0,name,t.id,category,CASE name
WHEN '!abraco' THEN 'Mande um abraço no chat.'
WHEN '!peteco' THEN 'Interaja com outro participante.'
WHEN '!apostar' THEN 'Consulte as apostas da live.'
WHEN '!bonk' THEN 'Dê um bonk de brincadeira.'
WHEN '!chatstats' THEN 'Consulte suas estatísticas do chat.'
WHEN '!clip' THEN 'Consulte o atalho para clipes.'
WHEN '!comandos' THEN 'Veja os comandos disponíveis.'
WHEN '!competicao' THEN 'Confira a competição do canal.'
WHEN '!corno' THEN 'Use a brincadeira do canal.'
WHEN '!discord' THEN 'Encontre o Discord da comunidade.'
WHEN '!doar' THEN 'Veja como apoiar o canal.'
WHEN '!duo' THEN 'Consulte informações sobre jogar em dupla.'
WHEN '!elolol' THEN 'Confira o elo no League of Legends.'
WHEN '!elovava' THEN 'Confira o elo no VALORANT.'
WHEN '!emotes' THEN 'Consulte os emotes do canal.'
WHEN '!exitlag' THEN 'Veja informações sobre o ExitLag.'
WHEN '!followage' THEN 'Veja há quanto tempo você segue o canal.'
WHEN '!gado' THEN 'Participe da brincadeira do chat.'
WHEN '!genshin' THEN 'Consulte informações de Genshin Impact.'
WHEN '!idadedaconta' THEN 'Confira a idade da sua conta.'
WHEN '!leaderboard' THEN 'Consulte a classificação do canal.'
WHEN '!leitada' THEN 'Use a brincadeira do chat.'
WHEN '!lindo' THEN 'Envie um elogio.'
WHEN '!loja' THEN 'Acesse a loja do canal.'
WHEN '!lurk' THEN 'Avise que vai assistir em silêncio.'
WHEN '!mentira' THEN 'Brinque com uma mensagem do chat.'
WHEN '!mira' THEN 'Confira a configuração da mira.'
WHEN '!mortes' THEN 'Confira o contador de mortes.'
WHEN '!mouse' THEN 'Veja o mouse usado pelo streamer.'
WHEN '!musica' THEN 'Descubra a música atual.'
WHEN '!musicaerrada' THEN 'Consulte como corrigir um pedido musical.'
WHEN '!pat' THEN 'Faça carinho virtual.'
WHEN '!pc' THEN 'Confira os componentes do PC.'
WHEN '!penis' THEN 'Use a brincadeira do canal.'
WHEN '!pix' THEN 'Veja como apoiar pelo Pix.'
WHEN '!pontos' THEN 'Confira seus pontos.'
WHEN '!proxima' THEN 'Veja a próxima música da fila.'
WHEN '!qi' THEN 'Participe da brincadeira de QI.'
WHEN '!quando' THEN 'Consulte a previsão da fila musical.'
WHEN '!quote' THEN 'Consulte uma frase da comunidade.'
WHEN '!resgatar' THEN 'Veja opções de resgate.'
WHEN '!sociais' THEN 'Acesse as redes sociais.'
WHEN '!solicitarmúsica' THEN 'Consulte como pedir uma música.'
WHEN '!sorteio' THEN 'Confira o sorteio atual.'
WHEN '!ticket' THEN 'Veja informações de tickets.'
WHEN '!tiktok' THEN 'Acesse o TikTok do canal.'
WHEN '!tinder' THEN 'Participe da brincadeira de pares.'
WHEN '!top' THEN 'Veja os destaques do ranking.'
WHEN '!troll' THEN 'Use a brincadeira do canal.'
WHEN '!twitter' THEN 'Acesse o perfil no X.'
WHEN '!uptime' THEN 'Confira o tempo da transmissão.'
WHEN '!vanish' THEN 'Consulte o comando de desaparecimento.'
WHEN '!volume' THEN 'Consulte o volume da música.'
WHEN '!voteskip' THEN 'Vote para pular a música.'
WHEN '!watchtime' THEN 'Veja seu tempo assistido.'
ELSE '' END,name,1,'','',0 FROM commands JOIN tags t ON t.label=category WHERE NOT EXISTS(SELECT 1 FROM edits);
