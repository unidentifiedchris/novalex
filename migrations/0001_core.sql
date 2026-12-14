CREATE TABLE colleges(id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL);
CREATE TABLE members(
  college TEXT NOT NULL REFERENCES colleges(id), subject TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('author','coordinator','reviewer','approver')),
  PRIMARY KEY(college,subject,role)
);
CREATE TABLE studies(
  id TEXT PRIMARY KEY NOT NULL, college TEXT NOT NULL REFERENCES colleges(id),
  question TEXT NOT NULL, cutoff TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE sources(
  study TEXT NOT NULL REFERENCES studies(id), id TEXT NOT NULL, title TEXT NOT NULL,
  url TEXT NOT NULL, edition TEXT NOT NULL, disposition TEXT NOT NULL
  CHECK(disposition IN ('admitted','excluded','reserved')), reason TEXT NOT NULL,
  PRIMARY KEY(study,id)
);
CREATE TABLE consultations(
  study TEXT NOT NULL REFERENCES studies(id), id TEXT NOT NULL, author TEXT NOT NULL,
  prompt TEXT NOT NULL, response TEXT NOT NULL, mode TEXT NOT NULL CHECK(mode IN ('manual','api')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(study,id)
);
CREATE TABLE inputs(
  study TEXT NOT NULL, consultation TEXT NOT NULL, source TEXT NOT NULL,
  PRIMARY KEY(study,consultation,source),
  FOREIGN KEY(study,consultation) REFERENCES consultations(study,id),
  FOREIGN KEY(study,source) REFERENCES sources(study,id)
);
CREATE TABLE versions(
  study TEXT NOT NULL REFERENCES studies(id), n INTEGER NOT NULL CHECK(n>0),
  author TEXT NOT NULL, method TEXT NOT NULL, limitations TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'draft' CHECK(state IN ('draft','review','returned','accepted','authorized')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(study,n)
);
CREATE TABLE findings(
  study TEXT NOT NULL, n INTEGER NOT NULL, id TEXT NOT NULL, consultation TEXT NOT NULL,
  claim TEXT NOT NULL, PRIMARY KEY(study,n,id),
  FOREIGN KEY(study,n) REFERENCES versions(study,n),
  FOREIGN KEY(study,consultation) REFERENCES consultations(study,id)
);
CREATE TABLE citations(
  study TEXT NOT NULL, n INTEGER NOT NULL, finding TEXT NOT NULL, source TEXT NOT NULL,
  locator TEXT NOT NULL, passage TEXT NOT NULL, supports INTEGER NOT NULL CHECK(supports IN (0,1)),
  checked_by TEXT, checked_at TEXT, CHECK((checked_by IS NULL)=(checked_at IS NULL)),
  PRIMARY KEY(study,n,finding,source,locator),
  FOREIGN KEY(study,n,finding) REFERENCES findings(study,n,id),
  FOREIGN KEY(study,source) REFERENCES sources(study,id)
);
CREATE TABLE assignments(
  id TEXT PRIMARY KEY NOT NULL, study TEXT NOT NULL, n INTEGER NOT NULL, reviewer TEXT NOT NULL,
  due TEXT NOT NULL, card_id TEXT UNIQUE, card_url TEXT, list_id TEXT, synced_at TEXT,
  sync TEXT NOT NULL CHECK(sync IN ('pending','sending','linked','uncertain','manual')),
  UNIQUE(study,n), FOREIGN KEY(study,n) REFERENCES versions(study,n)
);
CREATE TABLE events(
  id INTEGER PRIMARY KEY, study TEXT NOT NULL, n INTEGER NOT NULL, actor TEXT NOT NULL,
  action TEXT NOT NULL, reason TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(study,n) REFERENCES versions(study,n)
);
CREATE INDEX timeline ON events(study,n,id);
