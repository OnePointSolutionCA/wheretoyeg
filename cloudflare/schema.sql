-- Sponsor ad views and clicks, one row per Edmonton day, type, sponsor and placement. No personal data.
CREATE TABLE IF NOT EXISTS ad_counts (
  day       TEXT    NOT NULL,
  type      TEXT    NOT NULL CHECK (type IN ('view', 'click')),
  sponsor   TEXT    NOT NULL,
  placement TEXT    NOT NULL,
  n         INTEGER NOT NULL DEFAULT 0, -- counted here
  imported  INTEGER NOT NULL DEFAULT 0, -- counted on Vercel before the move (import-ad-history.mjs)
  PRIMARY KEY (day, type, sponsor, placement)
);

-- Form submissions whose email could not be sent, so no message is lost. Normal submissions are never stored.
-- /api/ad-stats reports how many are waiting. Delete a row once it is answered.
CREATE TABLE IF NOT EXISTS failed_forms (
  id   INTEGER PRIMARY KEY,
  at   TEXT NOT NULL, -- UTC
  form TEXT NOT NULL,
  data TEXT NOT NULL  -- JSON
);
