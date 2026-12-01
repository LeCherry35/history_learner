-- Source of all content. Source language: nodes, people, works EN; tests, facts RU.
-- Every *_text row: rev grows with each change of the text; src_rev is the source's rev
-- the translation was made from (NULL on the source row). src_rev < source rev = outdated.

CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT;

-- Program
CREATE TABLE node (
  id        TEXT PRIMARY KEY, -- slug, frozen at import; never changes with the title
  parent_id TEXT REFERENCES node(id),
  level     TEXT NOT NULL CHECK (level IN ('era', 'period', 'topic', 'point')),
  pos       INTEGER NOT NULL
) STRICT;
CREATE INDEX node_parent ON node(parent_id, pos);

CREATE TABLE node_text (
  id      TEXT NOT NULL REFERENCES node(id) ON DELETE CASCADE,
  lang    TEXT NOT NULL,
  title   TEXT NOT NULL,             -- with number and dates, as shown
  intro   TEXT,                      -- prose under a heading
  bullets TEXT NOT NULL DEFAULT '[]', -- JSON array of strings
  status  TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'checked')),
  rev     INTEGER NOT NULL DEFAULT 1,
  src_rev INTEGER,
  PRIMARY KEY (id, lang)
) STRICT;

-- People and works
CREATE TABLE person (
  id          TEXT PRIMARY KEY,      -- 'p1', 'p2', …; namesakes are separate rows
  qid         TEXT,                  -- Wikidata id; NULL with qid_checked = 1: no such item
  qid_checked INTEGER NOT NULL DEFAULT 0 CHECK (qid_checked IN (0, 1))
) STRICT;

CREATE TABLE work (
  id          TEXT PRIMARY KEY,      -- 'w1', …
  qid         TEXT,
  qid_checked INTEGER NOT NULL DEFAULT 0 CHECK (qid_checked IN (0, 1))
) STRICT;

CREATE TABLE person_text (
  id      TEXT NOT NULL REFERENCES person(id) ON DELETE CASCADE,
  lang    TEXT NOT NULL,
  name    TEXT NOT NULL,
  status  TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'checked')),
  rev     INTEGER NOT NULL DEFAULT 1,
  src_rev INTEGER,
  PRIMARY KEY (id, lang)
) STRICT;

CREATE TABLE work_text (
  id      TEXT NOT NULL REFERENCES work(id) ON DELETE CASCADE,
  lang    TEXT NOT NULL,
  title   TEXT NOT NULL,
  status  TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'checked')),
  rev     INTEGER NOT NULL DEFAULT 1,
  src_rev INTEGER,
  PRIMARY KEY (id, lang)
) STRICT;

CREATE TABLE work_author (
  work_id   TEXT NOT NULL REFERENCES work(id) ON DELETE CASCADE,
  person_id TEXT NOT NULL REFERENCES person(id),
  pos       INTEGER NOT NULL,
  PRIMARY KEY (work_id, pos)
) STRICT;

-- type and date stay on the mention: the sources may give them differently in different points.
CREATE TABLE node_person (
  node_id   TEXT NOT NULL REFERENCES node(id) ON DELETE CASCADE,
  pos       INTEGER NOT NULL,
  person_id TEXT NOT NULL REFERENCES person(id),
  type      TEXT NOT NULL,
  PRIMARY KEY (node_id, pos)
) STRICT;

CREATE TABLE node_work (
  node_id TEXT NOT NULL REFERENCES node(id) ON DELETE CASCADE,
  pos     INTEGER NOT NULL,
  work_id TEXT NOT NULL REFERENCES work(id),
  type    TEXT NOT NULL,
  date    TEXT,                      -- EN notation; Russian is derived by ruDate
  PRIMARY KEY (node_id, pos)
) STRICT;

-- Wikipedia articles of a Wikidata item
CREATE TABLE wiki_link (
  qid   TEXT NOT NULL,
  lang  TEXT NOT NULL,
  title TEXT NOT NULL,
  PRIMARY KEY (qid, lang)
) STRICT;

-- Tests. A topic has a test when it has questions or rounds.
CREATE TABLE question (
  id       TEXT PRIMARY KEY,         -- 'q1', …
  topic_id TEXT NOT NULL REFERENCES node(id),
  pos      INTEGER NOT NULL,
  level    TEXT NOT NULL CHECK (level IN ('easy', 'medium', 'hard')),
  answer   INTEGER NOT NULL          -- pos of the correct option
) STRICT;

CREATE TABLE question_text (
  id      TEXT NOT NULL REFERENCES question(id) ON DELETE CASCADE,
  lang    TEXT NOT NULL,
  q       TEXT NOT NULL,
  options TEXT NOT NULL,             -- JSON array; the order is the same in every language
  explain TEXT,
  status  TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'checked')),
  rev     INTEGER NOT NULL DEFAULT 1,
  src_rev INTEGER,
  PRIMARY KEY (id, lang)
) STRICT;

CREATE TABLE match_round (
  id       TEXT PRIMARY KEY,         -- 'r1', …
  topic_id TEXT NOT NULL REFERENCES node(id),
  pos      INTEGER NOT NULL,
  kind     TEXT
) STRICT;

CREATE TABLE match_round_text (
  id      TEXT NOT NULL REFERENCES match_round(id) ON DELETE CASCADE,
  lang    TEXT NOT NULL,
  title   TEXT NOT NULL,
  hint    TEXT,
  status  TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'checked')),
  rev     INTEGER NOT NULL DEFAULT 1,
  src_rev INTEGER,
  PRIMARY KEY (id, lang)
) STRICT;

-- A slot (box) has slot_id NULL; a card points to its slot.
CREATE TABLE match_item (
  id       TEXT PRIMARY KEY,         -- 'm1', …
  round_id TEXT NOT NULL REFERENCES match_round(id) ON DELETE CASCADE,
  slot_id  TEXT REFERENCES match_item(id) ON DELETE CASCADE,
  pos      INTEGER NOT NULL,
  wiki     TEXT                      -- English Wikipedia title, for the picture
) STRICT;

CREATE TABLE match_item_text (
  id      TEXT NOT NULL REFERENCES match_item(id) ON DELETE CASCADE,
  lang    TEXT NOT NULL,
  text    TEXT NOT NULL,
  status  TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'checked')),
  rev     INTEGER NOT NULL DEFAULT 1,
  src_rev INTEGER,
  PRIMARY KEY (id, lang)
) STRICT;

-- Facts
CREATE TABLE fact (
  id       TEXT PRIMARY KEY,         -- 'f1', …
  topic_id TEXT NOT NULL REFERENCES node(id),
  level    TEXT NOT NULL CHECK (level IN ('basic', 'advanced')),
  pos      INTEGER NOT NULL
) STRICT;

CREATE TABLE fact_text (
  id      TEXT NOT NULL REFERENCES fact(id) ON DELETE CASCADE,
  lang    TEXT NOT NULL,
  text    TEXT NOT NULL,
  status  TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'checked')),
  rev     INTEGER NOT NULL DEFAULT 1,
  src_rev INTEGER,
  PRIMARY KEY (id, lang)
) STRICT;

-- The user's data. node_id has no foreign key: progress outlives a removed node.
CREATE TABLE progress (
  node_id      TEXT PRIMARY KEY,
  status       TEXT CHECK (status IN ('in_progress', 'complete')),
  ord          REAL NOT NULL,
  started_at   TEXT,
  completed_at TEXT
) STRICT;

CREATE TABLE note (
  id         TEXT PRIMARY KEY,
  node_id    TEXT NOT NULL REFERENCES progress(node_id) ON DELETE CASCADE,
  pos        INTEGER NOT NULL,
  text       TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;

-- Test answers, a log. item_id: a question or a match card (no foreign key, like progress);
-- points are the ones given at the time.
CREATE TABLE answer (
  item_id  TEXT NOT NULL,
  at       TEXT NOT NULL,
  topic_id TEXT NOT NULL,
  correct  INTEGER NOT NULL CHECK (correct IN (0, 1)),
  points   INTEGER NOT NULL,
  PRIMARY KEY (item_id, at)
) STRICT;
