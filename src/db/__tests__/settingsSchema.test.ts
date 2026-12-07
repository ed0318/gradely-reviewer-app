import { describe, expect, it } from 'vitest';
import { openMigratedMemoryDatabase } from '../testing/memoryDatabase';

describe('the settings table', () => {
  it('has no credit column, holds the two points columns, and refuses a negative threshold', async () => {
    const database = await openMigratedMemoryDatabase();
    const columns = (await database.getAllAsync<{ name: string }>('PRAGMA table_info(settings)')).map((column) => column.name);
    expect(columns.filter((name) => name.includes('credit'))).toEqual([]);
    expect(columns).toEqual(expect.arrayContaining(['ad_explainer_accepted_at', 'sendable_units_cache']));
    await expect(database.runAsync('UPDATE settings SET low_points_threshold_units = -1 WHERE id = 1')).rejects.toThrow();
  });
});
