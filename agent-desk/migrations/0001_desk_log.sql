-- Every question the desk is asked. No IP addresses; emails and phone numbers are removed before saving.
CREATE TABLE desk_questions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  asked_at INTEGER NOT NULL,          -- milliseconds
  conversation TEXT NOT NULL,
  turn INTEGER NOT NULL,              -- 1 for the opening question
  question TEXT NOT NULL,
  question_key TEXT NOT NULL,         -- the question without filler words, to group repeats
  ready_made INTEGER NOT NULL,        -- 1 when it followed one of our own question links
  visitor TEXT NOT NULL,
  kind TEXT NOT NULL,                 -- assistant, crawler, tool, browser, unknown
  result TEXT NOT NULL,               -- answered, close, none
  fact_id TEXT,
  fact_question TEXT,
  coverage REAL
);
CREATE INDEX desk_questions_asked ON desk_questions (asked_at);
CREATE INDEX desk_questions_conversation ON desk_questions (conversation, id);
CREATE INDEX desk_questions_key ON desk_questions (question_key, asked_at);

-- What someone decided about an unanswered question. Ignored stays hidden; answered comes back if it's missed again.
CREATE TABLE desk_reviews (
  question_key TEXT PRIMARY KEY,
  status TEXT NOT NULL,
  reviewed_at INTEGER NOT NULL
);
