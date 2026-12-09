import type { Migration } from './migration';

/**
 * The end of an exam charge the app could not confirm.
 *
 * - `exam_attempts.charge_attempted_at`: epoch ms when the charge request for a
 *   `charging` attempt was first sent under its `charge_id`. Null: never sent,
 *   so the server cannot have seen the key and the amount may still change.
 *   A `charging` attempt already on the phone may have been sent by the app
 *   before this step, so it is marked sent at the migration time: from here it
 *   replays its saved amount and is never re-priced.
 * - `unconfirmed` joins the statuses: the server answered
 *   `idempotency_key_reused`, so the app cannot tell whether the points were
 *   taken. It is terminal: never retried, never settled, never an exam.
 *
 * A CHECK cannot be changed in place, so `exam_attempts` is rebuilt the way
 * 002 did it: with foreign keys on, dropping a table others point at would
 * cascade-delete its children, so the three attempt tables are copied aside,
 * dropped child first, made again and refilled, inside the migration's own
 * transaction. Every column, CHECK, foreign key and index of the version 3
 * tables is kept; the new column goes last, as the ALTER would have put it.
 * The row counts are checked before the copies are dropped: a mismatch fails
 * the CHECK of `migration_row_check` and the whole step rolls back.
 *
 * A restore needs no transform for this step: a backup written before it has
 * no `charge_attempted_at` (the restore fills null, then marks its `charging`
 * attempts sent) and no `unconfirmed` row.
 */
export const chargeAttemptedAt: Migration = {
  version: 4,
  sql: `
CREATE TABLE migrating_attempts AS SELECT * FROM exam_attempts;
CREATE TABLE migrating_attempt_questions AS SELECT * FROM attempt_questions;
CREATE TABLE migrating_attempt_answers AS SELECT * FROM attempt_answers;

DROP TABLE attempt_answers;
DROP TABLE attempt_questions;
DROP TABLE exam_attempts;

CREATE TABLE exam_attempts (
  id TEXT PRIMARY KEY,
  exam_id TEXT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  attempt_number INTEGER NOT NULL,
  charge_id TEXT NOT NULL UNIQUE,                                             -- The idempotency key the server charged under.
  units_charged INTEGER NOT NULL CHECK (units_charged >= 0),
  scheduled_at INTEGER,
  remind_minutes_before INTEGER,
  notification_id TEXT,                                                       -- The local reminder, to cancel it.
  started_at INTEGER,
  finished_at INTEGER,
  score REAL,
  total_points REAL,
  status TEXT NOT NULL CHECK (status IN ('charging', 'unconfirmed', 'scheduled', 'ready', 'in_progress', 'finished')),
  source_attempt_id TEXT,                                                     -- A retake copies its questions from this attempt; null: from the topic.
  only_missed INTEGER NOT NULL DEFAULT 0,                                     -- 1: only the questions that attempt got wrong.
  current_position INTEGER NOT NULL DEFAULT 0,                                -- Index of the question on screen, to resume.
  elapsed_seconds INTEGER NOT NULL DEFAULT 0,                                 -- Time taken, paused while the app is away.
  charge_attempted_at INTEGER CHECK (charge_attempted_at >= 0),               -- First send of the charge request; null: never sent.
  UNIQUE (exam_id, attempt_number)
);
CREATE INDEX exam_attempts__exam_finished ON exam_attempts(exam_id, finished_at);
CREATE INDEX exam_attempts__status_finished ON exam_attempts(status, finished_at);

CREATE TABLE attempt_questions (
  id TEXT PRIMARY KEY,
  attempt_id TEXT NOT NULL REFERENCES exam_attempts(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('multiple', 'truefalse', 'identification', 'essay')),
  question TEXT NOT NULL,
  point REAL NOT NULL,
  answer TEXT,
  choices TEXT,
  UNIQUE (attempt_id, position)
);

CREATE TABLE attempt_answers (
  id TEXT PRIMARY KEY,
  attempt_question_id TEXT NOT NULL UNIQUE REFERENCES attempt_questions(id) ON DELETE CASCADE,
  given_answer TEXT,
  is_correct INTEGER,                                                         -- Null until an essay is self-marked.
  is_flagged INTEGER NOT NULL DEFAULT 0
);

INSERT INTO exam_attempts (id, exam_id, attempt_number, charge_id, units_charged, scheduled_at, remind_minutes_before,
                           notification_id, started_at, finished_at, score, total_points, status,
                           source_attempt_id, only_missed, current_position, elapsed_seconds, charge_attempted_at)
  SELECT id, exam_id, attempt_number, charge_id, units_charged, scheduled_at, remind_minutes_before,
         notification_id, started_at, finished_at, score, total_points, status,
         source_attempt_id, only_missed, current_position, elapsed_seconds,
         CASE WHEN status = 'charging' THEN CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER) END
    FROM migrating_attempts;
INSERT INTO attempt_questions (id, attempt_id, position, type, question, point, answer, choices)
  SELECT id, attempt_id, position, type, question, point, answer, choices FROM migrating_attempt_questions;
INSERT INTO attempt_answers (id, attempt_question_id, given_answer, is_correct, is_flagged)
  SELECT id, attempt_question_id, given_answer, is_correct, is_flagged FROM migrating_attempt_answers;

CREATE TABLE migration_row_check (is_complete INTEGER NOT NULL CHECK (is_complete = 1));
INSERT INTO migration_row_check (is_complete)
  SELECT (SELECT COUNT(*) FROM exam_attempts) = (SELECT COUNT(*) FROM migrating_attempts)
     AND (SELECT COUNT(*) FROM attempt_questions) = (SELECT COUNT(*) FROM migrating_attempt_questions)
     AND (SELECT COUNT(*) FROM attempt_answers) = (SELECT COUNT(*) FROM migrating_attempt_answers);
DROP TABLE migration_row_check;

DROP TABLE migrating_attempt_answers;
DROP TABLE migrating_attempt_questions;
DROP TABLE migrating_attempts;
`,
};
