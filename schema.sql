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

