CREATE TABLE IF NOT EXISTS dossiers(id TEXT PRIMARY KEY NOT NULL, college TEXT NOT NULL, revision INTEGER NOT NULL, body TEXT NOT NULL CHECK(json_valid(body)));
CREATE INDEX IF NOT EXISTS tenant ON dossiers(college);
