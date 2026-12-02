-- Asli feedback database (Cloudflare D1 / SQLite)
-- Collects places, ratings and individual feedback from every source, so the
-- market can be graded later (Asli score, area rank, Market Index).
--
-- Rule of thumb: store raw facts here (one row per review, per rating snapshot,
-- per checklist tick). Scores are computed by the views at the bottom, so the
-- formula can change later without touching the data.

PRAGMA foreign_keys = ON;

-- Where a piece of feedback came from.
CREATE TABLE IF NOT EXISTS sources (
  id        INTEGER PRIMARY KEY,
  code      TEXT NOT NULL UNIQUE,      -- google, zomato, swiggy, asli_user, ...
  name      TEXT NOT NULL,
  kind      TEXT NOT NULL CHECK (kind IN ('platform','asli','survey','manual','combined')),
  weight    REAL NOT NULL DEFAULT 1.0  -- trust weight used by the scoring views
);

-- Types of place (matches the Asli page sections).
CREATE TABLE IF NOT EXISTS place_types (
  code  TEXT PRIMARY KEY,              -- food, stall, med, gro, dent, carp
  name  TEXT NOT NULL
);

-- One row per business.
CREATE TABLE IF NOT EXISTS places (
  id          INTEGER PRIMARY KEY,
  slug        TEXT NOT NULL UNIQUE,    -- stable id, e.g. the Asli ticker "MANG"
  name        TEXT NOT NULL,
  type        TEXT NOT NULL REFERENCES place_types(code),
  category    TEXT,                    -- Café, Biryani, 24-hour pharmacy, ...
  area        TEXT,                    -- Wanowrie, NIBM, ...
  city        TEXT NOT NULL DEFAULT 'Pune',
  address     TEXT,
  lat         REAL,
  lng         REAL,
  price_level INTEGER,                 -- ₹ for two (food) or per plate (stalls)
  status      TEXT NOT NULL DEFAULT 'listed' CHECK (status IN ('listed','pending','rejected','closed')),
  is_sample   INTEGER NOT NULL DEFAULT 0, -- 1 = made-up demo data, excluded from real grading
  added_by    TEXT,                    -- 'import', 'asli_user', 'oscar', ...
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS places_area_type ON places(area, type);

-- A place's page on each platform (Google Maps link, Zomato URL, ...).
CREATE TABLE IF NOT EXISTS place_links (
  place_id    INTEGER NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  source_id   INTEGER NOT NULL REFERENCES sources(id),
  external_id TEXT,
  url         TEXT,
  PRIMARY KEY (place_id, source_id)
);

-- Headline rating and review count as shown on a platform on a given date.
-- Take one snapshot per place per platform each week; trends come from these.
CREATE TABLE IF NOT EXISTS rating_snapshots (
  place_id     INTEGER NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  source_id    INTEGER NOT NULL REFERENCES sources(id),
  as_of        TEXT NOT NULL,          -- YYYY-MM-DD
  rating       REAL,                   -- 1..5
  review_count INTEGER,                -- total reviews on that platform
  new_reviews  INTEGER,                -- reviews added since the previous snapshot
  PRIMARY KEY (place_id, source_id, as_of)
);

-- One row per individual review / feedback.
CREATE TABLE IF NOT EXISTS reviews (
  id           INTEGER PRIMARY KEY,
  place_id     INTEGER NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  source_id    INTEGER NOT NULL REFERENCES sources(id),
  external_id  TEXT,                   -- platform review id, if known
  author       TEXT,
  rating       INTEGER CHECK (rating BETWEEN 1 AND 5),
  body         TEXT,
  review_date  TEXT,                   -- YYYY-MM-DD the customer wrote it
  replied      INTEGER,                -- 1 owner replied, 0 not, NULL unknown
  reply_body   TEXT,
  reply_date   TEXT,
  language     TEXT,
  status       TEXT NOT NULL DEFAULT 'ok' CHECK (status IN ('ok','pending','spam','duplicate','removed')),
  is_sample    INTEGER NOT NULL DEFAULT 0,
  fingerprint  TEXT NOT NULL UNIQUE,   -- stops the same review being loaded twice
  collected_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS reviews_place_date ON reviews(place_id, review_date);
CREATE INDEX IF NOT EXISTS reviews_source ON reviews(source_id);

-- Themes found in a review (food, service, price, ambience, wait, hygiene, ...).
CREATE TABLE IF NOT EXISTS review_tags (
  review_id INTEGER NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  theme     TEXT NOT NULL,
  sentiment INTEGER NOT NULL CHECK (sentiment IN (-1,0,1)), -- complaint / neutral / praise
  tagged_by TEXT NOT NULL DEFAULT 'rule',                   -- rule, ai, human
  PRIMARY KEY (review_id, theme)
);

-- The yes/no checklist questions for each type of place.
CREATE TABLE IF NOT EXISTS checklist_items (
  id         INTEGER PRIMARY KEY,
  place_type TEXT NOT NULL REFERENCES place_types(code),
  code       TEXT NOT NULL,            -- short key, e.g. clean, fast, polite
  question   TEXT NOT NULL,
  theme      TEXT,                     -- which theme a "yes" counts towards
  UNIQUE (place_type, code)
);

-- A customer's answers to the checklist, tied to their review.
CREATE TABLE IF NOT EXISTS checklist_answers (
  review_id INTEGER NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  item_id   INTEGER NOT NULL REFERENCES checklist_items(id),
  answer    INTEGER NOT NULL CHECK (answer IN (0,1)),
  PRIMARY KEY (review_id, item_id)
);

-- Measured numbers per place (wait minutes, reply %, delivery time, ...).
CREATE TABLE IF NOT EXISTS kpi_values (
  place_id INTEGER NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  kpi      TEXT NOT NULL,              -- wait, reply, deliv, pain, quote, ...
  as_of    TEXT NOT NULL,
  value    REAL NOT NULL,
  source   TEXT,                       -- how it was measured
  PRIMARY KEY (place_id, kpi, as_of)
);

-- Things people send in through the Asli page (new place or review), with
-- the ₹50 credit workflow. Mobile number is kept only here, for paying credit.
CREATE TABLE IF NOT EXISTS submissions (
  id            INTEGER PRIMARY KEY,
  kind          TEXT NOT NULL CHECK (kind IN ('new_place','review')),
  place_id      INTEGER REFERENCES places(id) ON DELETE SET NULL,
  review_id     INTEGER REFERENCES reviews(id) ON DELETE SET NULL,
  submitter     TEXT,
  mobile        TEXT,
  has_photo     INTEGER NOT NULL DEFAULT 0,
  visited_ok    INTEGER NOT NULL DEFAULT 0, -- ticked "I visited, I don't work there"
  credit        INTEGER NOT NULL DEFAULT 0, -- ₹ promised
  status        TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','paid')),
  checked_note  TEXT,
  ip_hash       TEXT,                  -- hashed, used only to limit spam
  user_agent    TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  decided_at    TEXT
);
CREATE INDEX IF NOT EXISTS submissions_status ON submissions(status, created_at);
CREATE INDEX IF NOT EXISTS submissions_ip ON submissions(ip_hash, created_at);

-- Records each data load, so you can see what came in when.
CREATE TABLE IF NOT EXISTS imports (
  id         INTEGER PRIMARY KEY,
  label      TEXT NOT NULL,
  rows_added INTEGER,
  note       TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ---------------------------------------------------------------------------
-- Scoring views. Real data only (is_sample = 0) unless the name says _all.
-- ---------------------------------------------------------------------------

-- Latest platform rating per place.
DROP VIEW IF EXISTS v_latest_rating;
CREATE VIEW v_latest_rating AS
SELECT s.place_id, s.source_id, src.code AS source, s.as_of, s.rating, s.review_count
FROM rating_snapshots s
JOIN sources src ON src.id = s.source_id
WHERE src.kind = 'platform'
  AND s.as_of = (SELECT MAX(as_of) FROM rating_snapshots x
                 WHERE x.place_id = s.place_id AND x.source_id = s.source_id AND x.rating IS NOT NULL);

-- Per place: review stats from individual reviews, last 90 days and all time.
DROP VIEW IF EXISTS v_review_stats;
CREATE VIEW v_review_stats AS
SELECT r.place_id,
       COUNT(*)                                             AS reviews,
       ROUND(AVG(r.rating), 2)                              AS avg_rating,
       SUM(r.review_date >= date('now','-90 days'))         AS reviews_90d,
       ROUND(AVG(CASE WHEN r.review_date >= date('now','-90 days') THEN r.rating END), 2) AS avg_90d,
       ROUND(1.0 * SUM(r.rating <= 2) / COUNT(*), 3)        AS low_share,
       ROUND(1.0 * SUM(r.replied = 1) / NULLIF(SUM(r.replied IS NOT NULL), 0), 3) AS reply_rate
FROM reviews r
WHERE r.status = 'ok'
GROUP BY r.place_id;

-- Asli score: platform ratings weighted by review count (and source weight),
-- plus verified Asli-user reviews counted as their own platform.
DROP VIEW IF EXISTS v_asli_score_all;
CREATE VIEW v_asli_score_all AS
WITH parts AS (
  SELECT lr.place_id, lr.rating, COALESCE(lr.review_count, 1) * src.weight AS w
  FROM v_latest_rating lr JOIN sources src ON src.id = lr.source_id
  UNION ALL
  SELECT r.place_id, AVG(r.rating), COUNT(*) * src.weight
  FROM reviews r JOIN sources src ON src.id = r.source_id
  WHERE src.code = 'asli_user' AND r.status = 'ok'
  GROUP BY r.place_id
)
SELECT p.id AS place_id, p.slug, p.name, p.type, p.category, p.area, p.is_sample,
       ROUND(SUM(parts.rating * parts.w) / SUM(parts.w), 2) AS asli_score,
       CAST(SUM(parts.w) AS INTEGER) AS weight
FROM places p JOIN parts ON parts.place_id = p.id
WHERE p.status = 'listed'
GROUP BY p.id;

DROP VIEW IF EXISTS v_asli_score;
CREATE VIEW v_asli_score AS SELECT * FROM v_asli_score_all WHERE is_sample = 0;

-- Rank inside each area and type (best score first; more reviews breaks ties).
DROP VIEW IF EXISTS v_area_rank_all;
CREATE VIEW v_area_rank_all AS
SELECT a.*,
       RANK() OVER (PARTITION BY a.area, a.type ORDER BY a.asli_score DESC, a.weight DESC) AS area_rank,
       COUNT(*) OVER (PARTITION BY a.area, a.type) AS area_places
FROM v_asli_score_all a;

-- Market grade per area and type: the average, the spread and the leaders.
DROP VIEW IF EXISTS v_market_grade_all;
CREATE VIEW v_market_grade_all AS
SELECT area, type, is_sample,
       COUNT(*) AS places,
       ROUND(SUM(asli_score * weight) / SUM(weight), 2) AS market_score,
       ROUND(MIN(asli_score), 2) AS lowest,
       ROUND(MAX(asli_score), 2) AS highest,
       SUM(weight) AS reviews
FROM v_asli_score_all
GROUP BY area, type, is_sample;

-- Most common complaints and praise per area and type.
DROP VIEW IF EXISTS v_theme_mix;
CREATE VIEW v_theme_mix AS
SELECT p.area, p.type, t.theme, p.is_sample,
       SUM(t.sentiment = -1) AS complaints,
       SUM(t.sentiment = 1)  AS praise
FROM review_tags t
JOIN reviews r ON r.id = t.review_id AND r.status = 'ok'
JOIN places p ON p.id = r.place_id
GROUP BY p.area, p.type, t.theme, p.is_sample;

-- Checklist "yes" rate per place and question.
DROP VIEW IF EXISTS v_checklist_rate;
CREATE VIEW v_checklist_rate AS
SELECT r.place_id, ci.place_type, ci.code, ci.question,
       COUNT(*) AS answers, ROUND(AVG(ca.answer), 3) AS yes_rate
FROM checklist_answers ca
JOIN checklist_items ci ON ci.id = ca.item_id
JOIN reviews r ON r.id = ca.review_id AND r.status = 'ok'
GROUP BY r.place_id, ci.id;

-- Real places only, ranked among real places.
DROP VIEW IF EXISTS v_area_rank;
CREATE VIEW v_area_rank AS
SELECT a.*,
       RANK() OVER (PARTITION BY a.area, a.type ORDER BY a.asli_score DESC, a.weight DESC) AS area_rank,
       COUNT(*) OVER (PARTITION BY a.area, a.type) AS area_places
FROM v_asli_score a;

-- Reviews whose text appears more than once at the same place (copy-paste, possible fake).
DROP VIEW IF EXISTS v_suspicious_reviews;
CREATE VIEW v_suspicious_reviews AS
SELECT r.place_id, r.id AS review_id, r.author, r.rating, r.review_date, r.body,
       COUNT(*) OVER (PARTITION BY r.place_id, lower(trim(r.body))) AS same_text
FROM reviews r
WHERE r.status = 'ok' AND r.body IS NOT NULL AND length(r.body) >= 15;
