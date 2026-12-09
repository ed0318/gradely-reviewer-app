import { describe, expect, it } from 'vitest';
import { formatDateAndTime, formatDateAndTimeSpoken } from '../formatDateTime';

const moment = new Date(2026, 11, 8, 9, 41).getTime();

describe('formatDateAndTime', () => {
  it('writes a date and a time with a dot between', () => {
    const text = formatDateAndTime(moment);
    expect(text).toContain('2026');
    expect(text).toContain(' · ');
    expect(text).toMatch(/9:41/);
  });

  it('says the same moment with "at" for a screen reader', () => {
    const text = formatDateAndTimeSpoken(moment);
    expect(text).toContain('2026');
    expect(text).toContain(' at ');
    expect(text).not.toContain('·');
    expect(text).toMatch(/9:41/);
  });
});
