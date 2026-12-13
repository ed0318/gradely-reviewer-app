import { describe, expect, it } from 'vitest';
import { MIGRATIONS, SCHEMA_VERSION } from '../migrations';
import { readSchemaVersion, runMigrations } from '../runMigrations';
import { getProfile } from '../repositories/account';
import { readBackupTables, restoreBackupTables } from '../repositories/backupRestore';
import { seedPersonData } from '../testing/backupFixtures';
import { openMemoryDatabase, openMigratedMemoryDatabase } from '../testing/memoryDatabase';

const VERSION_BEFORE = 4;

describe('migration 005 (profile.place_code)', () => {
  it('adds the column to a version 4 phone and leaves its profile row, with no city, as it was', async () => {
    const database = openMemoryDatabase();
    await runMigrations(database, MIGRATIONS.filter((migration) => migration.version <= VERSION_BEFORE));
    expect(await readSchemaVersion(database)).toBe(VERSION_BEFORE);
    await database.runAsync(
      "INSERT INTO profile (id, account_id, email, first_name, last_name, photo_path) VALUES (1, 'account-1', 'ana@example.com', 'Ana', 'Cruz', 'profile/avatar.jpg')",
    );

    await runMigrations(database, MIGRATIONS);

    expect(await readSchemaVersion(database)).toBe(SCHEMA_VERSION);
    expect(await getProfile(database)).toEqual({
      accountId: 'account-1',
      email: 'ana@example.com',
      firstName: 'Ana',
      lastName: 'Cruz',
      photoPath: 'profile/avatar.jpg',
      placeCode: null,
    });
  });

  it('accepts a 10-digit code or none, and refuses any other length', async () => {
    const database = await openMigratedMemoryDatabase();
    await seedPersonData(database);
    await database.runAsync("UPDATE profile SET place_code = '1381600000'");
    await database.runAsync('UPDATE profile SET place_code = NULL');
    await expect(database.runAsync("UPDATE profile SET place_code = '138'")).rejects.toThrow();
  });
});

describe('the city and backups (account fields stay out of a backup)', () => {
  it('writes no profile or city into a backup, and a restore leaves the phone city alone', async () => {
    const source = await openMigratedMemoryDatabase();
    await seedPersonData(source);
    await source.runAsync("UPDATE profile SET place_code = '0401000000'");
    const backup = await readBackupTables(source);
    expect(JSON.stringify(backup)).not.toContain('0401000000');
    expect(Object.keys(backup.tables)).not.toContain('profile');

    const target = await openMigratedMemoryDatabase();
    await seedPersonData(target);
    await target.runAsync("UPDATE profile SET place_code = '1381600000'");
    await restoreBackupTables(target, backup);
    expect((await getProfile(target))?.placeCode).toBe('1381600000');
  });
});
