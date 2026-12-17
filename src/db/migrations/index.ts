import { initialSchema } from './001_initialSchema';
import { chargingAttempts } from './002_chargingAttempts';
import { backupTables } from './003_backup';
import { chargeAttemptedAt } from './004_chargeAttemptedAt';
import { profilePlace } from './005_profilePlace';
import { notices } from './006_notices';
import { topicTemplates } from './007_topicTemplates';
import type { Migration } from './migration';

/** Every migration, oldest first. Add new ones at the end with the next version number; never edit a shipped one. */
export const MIGRATIONS: readonly Migration[] = [initialSchema, chargingAttempts, backupTables, chargeAttemptedAt, profilePlace, notices, topicTemplates];

export const SCHEMA_VERSION = MIGRATIONS[MIGRATIONS.length - 1].version;

/**
 * The oldest schema a backup can be restored from. Schema 1 only ever existed in
 * pre-release test builds, and its attempts had no `charging` state.
 */
export const MIN_RESTORABLE_SCHEMA = 2;
