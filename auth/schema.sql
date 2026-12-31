-- Apply to an empty Mindesigned account database. No map content is stored.
CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY, created INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS profiles (owner TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE, username TEXT NOT NULL COLLATE NOCASE UNIQUE, display_name TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS passkeys (
  id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  public_key BLOB NOT NULL, counter INTEGER NOT NULL, created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS passkey_owner ON passkeys(owner);
CREATE TABLE IF NOT EXISTS sessions (
  digest TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS challenges (
  digest TEXT PRIMARY KEY, purpose TEXT NOT NULL, challenge TEXT NOT NULL,
  owner TEXT, session TEXT, expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS attempts (
  bucket TEXT PRIMARY KEY, total INTEGER NOT NULL, expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires);
CREATE INDEX IF NOT EXISTS challenge_expiry ON challenges(expires);
CREATE INDEX IF NOT EXISTS attempt_expiry ON attempts(expires);
