import { describe, expect, it } from 'vitest';
import { normalizeForSearch } from '../searchText';

describe('normalizeForSearch', () => {
  it('lower-cases and trims', () => {
    expect(normalizeForSearch('  Algebra Drill ')).toBe('algebra drill');
  });

  it('makes an accent typed as one character equal to the same accent typed as two', () => {
    const composed = 'café';
    const decomposed = 'café';
    expect(composed).not.toBe(decomposed);
    expect(normalizeForSearch(composed)).toBe(normalizeForSearch(decomposed));
  });
});
