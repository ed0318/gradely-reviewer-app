import { describe, expect, it } from 'vitest';
import { keyStartsWith, STALE, type QueryKey } from '../queryKeys';
import { QUERY_ROOTS } from '../queryRoots';

describe('keyStartsWith', () => {
  const key: QueryKey = ['exams', 'list', { search: 'bio', segment: 'all' }];

  it('matches a root by its first part', () => {
    expect(keyStartsWith(key, 'exams')).toBe(true);
    expect(keyStartsWith(key, 'topics')).toBe(false);
  });

  it('matches the first few parts, comparing objects by value', () => {
    expect(keyStartsWith(key, ['exams', 'list'])).toBe(true);
    expect(keyStartsWith(key, ['exams', 'list', { search: 'bio', segment: 'all' }])).toBe(true);
    expect(keyStartsWith(key, ['exams', 'list', { search: 'chem', segment: 'all' }])).toBe(false);
    expect(keyStartsWith(key, ['exams', 'detail'])).toBe(false);
  });

  it('never matches a prefix longer than the key', () => {
    expect(keyStartsWith(['exams'], ['exams', 'list'])).toBe(false);
  });

  it('has one root per feature the spec names, and a unique STALE', () => {
    expect(Object.values(QUERY_ROOTS).sort()).toEqual(['backup', 'exams', 'local', 'notices', 'points', 'progress', 'questions', 'settings', 'study', 'topics']);
    expect(typeof STALE).toBe('symbol');
  });
});
