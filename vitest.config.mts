import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

/**
 * Tests run in Node against real SQLite (better-sqlite3), so the schema and the
 * repositories are checked with the same SQL the phone runs.
 *
 * The phone's own time zone is set to New York on purpose: the app reads days and
 * times in Manila, the server's zone, so any code still reading the phone's zone
 * fails here. `REVIEWER_TEST_TZ=Pacific/Kiritimati npm test` runs the whole suite
 * under another one.
 */
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
    env: { TZ: process.env.REVIEWER_TEST_TZ ?? 'America/New_York' },
    setupFiles: ['./src/testing/resetServerClock.ts'],
  },
});
