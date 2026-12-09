import type { Migration } from './migration';

/**
 * The person's city or municipality on this phone.
 *
 * - `profile.place_code`: the 10-digit PSGC code from the bundled list
 *   (`src/data/psgc-places.json`); the names are looked up from it, never
 *   stored. Null: no city picked yet. Existing rows stay null (no backfill):
 *   setup asks for it once.
 *
 * It is a copy of what the account holds, kept so the city shows offline and
 * the setup check needs no network. Like the name, it is not in a backup: the
 * account brings it to a new phone, so a restore needs no transform.
 */
export const profilePlace: Migration = {
  version: 5,
  sql: `
ALTER TABLE profile ADD COLUMN place_code TEXT CHECK (place_code IS NULL OR length(place_code) = 10);
`,
};
