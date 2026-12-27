CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  profile TEXT NOT NULL DEFAULT '{}',
  revision INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS subjects (id TEXT PRIMARY KEY, title TEXT NOT NULL);
INSERT OR IGNORE INTO subjects VALUES ('mehnat','Mehnat huquqi');
INSERT OR IGNORE INTO subjects(id,title) VALUES
  ('notariat','Notariat');
CREATE TABLE IF NOT EXISTS progress (
  user_id TEXT NOT NULL REFERENCES users(id),
  subject TEXT NOT NULL REFERENCES subjects(id),
  data TEXT NOT NULL,
  revision INTEGER NOT NULL,
  updated INTEGER NOT NULL,
  PRIMARY KEY(user_id,subject)
);
CREATE TABLE IF NOT EXISTS sessions (
  digest TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires);
CREATE TABLE IF NOT EXISTS library_marks (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  doc TEXT NOT NULL,
  anchor TEXT NOT NULL,
  note TEXT NOT NULL,
  marked INTEGER NOT NULL CHECK (marked IN (0,1)),
  saved INTEGER NOT NULL CHECK (saved IN (0,1)),
  rev INTEGER NOT NULL CHECK (rev>0),
  PRIMARY KEY(user_id,doc,anchor)
);

