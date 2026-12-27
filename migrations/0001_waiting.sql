-- Who wants an email when the first version is out. Nothing else about them.
CREATE TABLE waiting (
  email TEXT PRIMARY KEY,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
) STRICT, WITHOUT ROWID;
