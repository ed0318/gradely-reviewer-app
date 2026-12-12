import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * B3 for the backup, settings and low-points reads (docs/specs/reviewer-query-layer.md, Offline): a query file used
 * by Wave B imports nothing from `src/api`, so these reads work with the dev offline switch on and with no API
 * configured. The signal and the save actions are held to the same line, since they run beside the reads.
 */

const FEATURES = join(__dirname, '..', '..');
const FILES = ['backup/queries.ts', 'backup/cache.ts', 'backup/backupChangeSignal.ts', 'backup/actions.ts', 'points/lowPointsQueries.ts'];
const importLines = (file: string) => readFileSync(join(FEATURES, file), 'utf8').split('\n').filter((line) => /^\s*(import|export)\b.*\bfrom\b/.test(line));

describe('backup and settings queries stay off the network', () => {
  it.each(FILES)('%s imports nothing from src/api', (file) => {
    expect(importLines(file).filter((line) => /['"](@\/api|\.\.?\/(\.\.\/)*api)\b/.test(line))).toEqual([]);
  });

  it('the signal, the actions, the cache and the query files import the layer without its hooks, so they load without a navigation library', () => {
    for (const file of FILES) expect(importLines(file).filter((line) => /from '@\/lib\/query'/.test(line)), file).toEqual([]);
  });
});
