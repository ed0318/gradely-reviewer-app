import type { Migration } from './migration';

/**
 * What this phone has told the person, for the Notifications list and the bell.
 *
 * - `notices`: one row per notification the phone rang or will ring (study reminder, exam reminder,
 *   low-points alert) and per points update discovered in Points history (received, taken back).
 *   `fire_at` later than now means "still to come": such a row is kept but never listed. `read_at`
 *   null keeps the blue dot. Same shape as gradely-app's `notification_log`.
 * - `settings.notices_seen_at`: epoch ms the list was last opened; the bell counts rows after it.
 *   gradely-app keeps this on its `reminder_settings` row, which the reviewer does not have.
 * - `settings.points_notice_after_id`: the highest point transaction id already turned into a row.
 *   Null: never looked, so the first look only sets it (no flood of old transfers after the update).
 *
 * Additive only: no existing row changes. Notices are phone-only, so a backup carries none and a
 * restore needs no transform (the new `settings` columns have defaults).
 */
export const notices: Migration = {
  version: 6,
  sql: `
CREATE TABLE notices (
  id TEXT PRIMARY KEY,                                                        -- 'study:2026-12-14', 'exam:<notificationId>', 'low-points:<uuid>', 'points:<transactionId>'
  kind TEXT NOT NULL CHECK (kind IN ('study', 'exam', 'low_points', 'points_received', 'points_taken_back')),
  title TEXT NOT NULL,                                                        -- As the phone showed it (or would have).
  body TEXT NOT NULL,                                                         -- As the phone showed it.
  url TEXT NOT NULL,                                                          -- The route a tap opens.
  fire_at INTEGER NOT NULL,                                                   -- Epoch ms it rings or rang.
  read_at INTEGER                                                             -- Epoch ms it was tapped; null keeps its dot.
);
CREATE INDEX notices__fire_at ON notices(fire_at);

ALTER TABLE settings ADD COLUMN notices_seen_at INTEGER NOT NULL DEFAULT 0;
ALTER TABLE settings ADD COLUMN points_notice_after_id INTEGER;
`,
};
