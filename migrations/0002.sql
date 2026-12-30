CREATE TABLE IF NOT EXISTS command_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at_ms INTEGER NOT NULL,
  actor TEXT NOT NULL,
  avatar TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('POST','PATCH','DELETE')),
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  old_name TEXT,
  old_category TEXT
);
CREATE INDEX IF NOT EXISTS idx_history_time ON command_history(at_ms);
