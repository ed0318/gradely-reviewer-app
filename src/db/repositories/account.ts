import type { SQLiteDatabase } from 'expo-sqlite';
import type { Profile, Settings } from '../records';
import { toSqlBoolean } from './sqlPlaceholders';

/** The signed-in account's copy on this phone (one row), and the app's settings (always one row). */

type ProfileRow = { account_id: string; email: string; first_name: string; last_name: string; photo_path: string | null; place_code: string | null };
type SettingsRow = {
  low_points_alert_on: number;
  low_points_threshold_units: number;
  low_points_alerted: number;
  balance_units_cache: number | null;
  balance_checked_at: number | null;
  sendable_units_cache: number | null;
  ad_explainer_accepted_at: number | null;
};

export async function getProfile(database: SQLiteDatabase): Promise<Profile | null> {
  const row = await database.getFirstAsync<ProfileRow>('SELECT account_id, email, first_name, last_name, photo_path, place_code FROM profile WHERE id = 1');
  if (!row) return null;
  return { accountId: row.account_id, email: row.email, firstName: row.first_name, lastName: row.last_name, photoPath: row.photo_path, placeCode: row.place_code };
}

/** Saves the profile, replacing the one before. */
export async function saveProfile(database: SQLiteDatabase, profile: Profile): Promise<void> {
  await database.runAsync(
    `INSERT INTO profile (id, account_id, email, first_name, last_name, photo_path, place_code) VALUES (1, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET account_id = excluded.account_id, email = excluded.email, first_name = excluded.first_name,
       last_name = excluded.last_name, photo_path = excluded.photo_path, place_code = excluded.place_code`,
    profile.accountId,
    profile.email,
    profile.firstName,
    profile.lastName,
    profile.photoPath,
    profile.placeCode,
  );
}

export async function deleteProfile(database: SQLiteDatabase): Promise<void> {
  await database.runAsync('DELETE FROM profile');
}

export async function getSettings(database: SQLiteDatabase): Promise<Settings> {
  const row = await database.getFirstAsync<SettingsRow>('SELECT * FROM settings WHERE id = 1');
  if (!row) throw new Error('The settings row is missing; the schema seeds it.');
  return {
    lowPointsAlertOn: row.low_points_alert_on === 1,
    lowPointsThresholdUnits: row.low_points_threshold_units,
    lowPointsAlerted: row.low_points_alerted === 1,
    balanceUnitsCache: row.balance_units_cache,
    balanceCheckedAt: row.balance_checked_at,
    sendableUnitsCache: row.sendable_units_cache,
    adExplainerAcceptedAt: row.ad_explainer_accepted_at,
  };
}

export type LowPointsAlertSettings = Pick<Settings, 'lowPointsAlertOn' | 'lowPointsThresholdUnits'>;

/** Saves the alert switch and threshold, and re-arms the alert. */
export async function saveLowPointsAlertSettings(database: SQLiteDatabase, alert: LowPointsAlertSettings): Promise<void> {
  await database.runAsync(
    'UPDATE settings SET low_points_alert_on = ?, low_points_threshold_units = ?, low_points_alerted = 0 WHERE id = 1',
    toSqlBoolean(alert.lowPointsAlertOn),
    alert.lowPointsThresholdUnits,
  );
}

export async function saveLowPointsAlerted(database: SQLiteDatabase, isAlerted: boolean): Promise<void> {
  await database.runAsync('UPDATE settings SET low_points_alerted = ? WHERE id = 1', toSqlBoolean(isAlerted));
}

/** Keeps the last balance the server reported, for showing offline. */
export async function saveBalanceCache(database: SQLiteDatabase, balanceUnits: number, checkedAt: number): Promise<void> {
  if (!Number.isInteger(balanceUnits)) throw new RangeError(`Balances are whole units, got ${balanceUnits}.`);
  await database.runAsync('UPDATE settings SET balance_units_cache = ?, balance_checked_at = ? WHERE id = 1', balanceUnits, checkedAt);
}

/** Keeps the last sendable amount the server reported, for showing offline. */
export async function saveSendableCache(database: SQLiteDatabase, sendableUnits: number): Promise<void> {
  if (!Number.isInteger(sendableUnits) || sendableUnits < 0) throw new RangeError(`Sendable amounts are whole units, got ${sendableUnits}.`);
  await database.runAsync('UPDATE settings SET sendable_units_cache = ? WHERE id = 1', sendableUnits);
}

/** The "earn points with ads" explainer was accepted; it is not shown again. */
export async function saveAdExplainerAccepted(database: SQLiteDatabase, acceptedAt: number): Promise<void> {
  await database.runAsync('UPDATE settings SET ad_explainer_accepted_at = ? WHERE id = 1', acceptedAt);
}

export async function saveProfileName(database: SQLiteDatabase, firstName: string, lastName: string): Promise<void> {
  await database.runAsync('UPDATE profile SET first_name = ?, last_name = ? WHERE id = 1', firstName, lastName);
}

/** The photo's path relative to the app's document folder, or null to remove it. */
export async function saveProfilePhotoPath(database: SQLiteDatabase, photoPath: string | null): Promise<void> {
  await database.runAsync('UPDATE profile SET photo_path = ? WHERE id = 1', photoPath);
}

/** The PSGC code of the person's city or municipality. It can be changed but never cleared, so there is no null. */
export async function saveProfilePlace(database: SQLiteDatabase, placeCode: string): Promise<void> {
  if (!/^\d{10}$/.test(placeCode)) throw new RangeError(`A place code is 10 digits, got "${placeCode}".`);
  await database.runAsync('UPDATE profile SET place_code = ? WHERE id = 1', placeCode);
}
