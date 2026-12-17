import { describe, expect, it } from 'vitest';
import { consumeSetupJustFinished, markSetupJustFinished } from '../setupFinishedSignal';
import { INSPIRATION_ENTRIES } from '../inspirationContent';

describe('the bundled inspiration', () => {
  it('has unique ids and quotes of 1 to 160 characters', () => {
    const ids = INSPIRATION_ENTRIES.map((entry) => entry.id);
    expect(INSPIRATION_ENTRIES.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
    for (const entry of INSPIRATION_ENTRIES) {
      expect(entry.text.trim()).not.toBe('');
      expect(entry.text.length).toBeLessThanOrEqual(160);
    }
  });

  it('holds quotes only: no Bible verse, reference or kind field', () => {
    for (const entry of INSPIRATION_ENTRIES) {
      expect(Object.keys(entry).sort()).toEqual(['author', 'id', 'text']);
      expect(entry.id.startsWith('quote:')).toBe(true);
    }
  });
});

describe('the setup-just-finished signal', () => {
  it('is read once, then clears', () => {
    expect(consumeSetupJustFinished()).toBe(false);
    markSetupJustFinished();
    expect(consumeSetupJustFinished()).toBe(true);
    expect(consumeSetupJustFinished()).toBe(false);
  });
});
