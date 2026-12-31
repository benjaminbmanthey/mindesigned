CREATE TABLE IF NOT EXISTS maps (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  title TEXT NOT NULL, revision TEXT NOT NULL, modified INTEGER NOT NULL, bytes INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS maps_owner ON maps(owner, modified DESC);
CREATE TABLE IF NOT EXISTS map_parts (
  map_id TEXT NOT NULL REFERENCES maps(id) ON DELETE CASCADE,
  seq INTEGER NOT NULL, body TEXT NOT NULL,
  PRIMARY KEY(map_id, seq)
);
-- Additive collaboration tables. Existing maps remain private by default.
CREATE TABLE IF NOT EXISTS map_access (
  map_id TEXT NOT NULL REFERENCES maps(id) ON DELETE CASCADE,
  member TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK(role IN ('viewer','editor')),
  PRIMARY KEY(map_id,member)
);
CREATE INDEX IF NOT EXISTS access_member ON map_access(member);
CREATE TABLE IF NOT EXISTS map_presence (
  map_id TEXT NOT NULL REFERENCES maps(id) ON DELETE CASCADE,
  member TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  seen INTEGER NOT NULL,
  PRIMARY KEY(map_id,member)
);
