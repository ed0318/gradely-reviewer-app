import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * B3 for the topic and question reads (docs/specs/reviewer-query-layer.md, Offline): a query file used by Wave B imports
 * nothing from `src/api`, so these reads work with the dev offline switch on and with no API configured. The change
 * signal and the save actions are held to the same line, since they run beside the reads.
 */

const FEATURES = join(__dirname, '..', '..');
const FILES = [
  'topics/queries.ts',
  'topics/cache.ts',
  'topics/actions.ts',
  'topics/topicsChangeSignal.ts',
  'questions/queries.ts',
  'questions/cache.ts',
  'questions/actions.ts',
  'flashcards/deckQueries.ts',
  'questionImport/actions.ts',
];
const importLines = (file: string) => readFileSync(join(FEATURES, file), 'utf8').split('\n').filter((line) => /^\s*(import|export)\b.*\bfrom\b/.test(line));

describe('topic and question queries stay off the network', () => {
  it.each(FILES)('%s imports nothing from src/api', (file) => {
    expect(importLines(file).filter((line) => /['"](@\/api|\.\.?\/(\.\.\/)*api)\b/.test(line))).toEqual([]);
  });

  it('the signal and the save actions import the layer without its hooks, so they load without a navigation library', () => {
    for (const file of ['topics/actions.ts', 'topics/topicsChangeSignal.ts', 'questions/actions.ts', 'topics/cache.ts', 'questions/cache.ts', 'topics/queries.ts', 'questions/queries.ts']) {
      expect(importLines(file).filter((line) => /from '@\/lib\/query'/.test(line))).toEqual([]);
    }
  });
});
