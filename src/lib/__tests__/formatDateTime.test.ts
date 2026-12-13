import { describe, expect, it } from 'vitest';
import { manilaEpoch } from '../manilaDay';
import { formatDateAndTime, formatDateAndTimeSpoken } from '../formatDateTime';

const moment = manilaEpoch(2026, 12, 8, 9, 41);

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

  it('reads the same words in any phone zone, because it is Manila\'s clock', () => {
    const inManila = formatDateAndTime(moment);
    for (const zone of ['America/New_York', 'Pacific/Kiritimati', 'Pacific/Pago_Pago']) {
      const previous = process.env.TZ;
      process.env.TZ = zone;
      expect(formatDateAndTime(moment)).toBe(inManila);
      process.env.TZ = previous;
    }
  });
});
