import { describe, expect, it } from 'vitest';
import { formatBackupDay, formatBackupShortDay, formatBackupSize, parseBackupDate } from '../backupDates';
import { summarizeBackupSetting } from '../backupRowSummary';
import { manilaEpoch } from '@/lib/manilaDay';

const NOW = new Date(manilaEpoch(2026, 12, 8, 12, 0));

describe('backup dates', () => {
  it('leaves the year off a date this year and adds it otherwise', () => {
    expect(formatBackupDay(new Date(manilaEpoch(2026, 12, 7)), NOW)).not.toContain('2026');
    expect(formatBackupDay(new Date(manilaEpoch(2025, 12, 7)), NOW)).toContain('2025');
  });

  it('writes the header date in capitals', () => {
    const text = formatBackupShortDay(new Date(manilaEpoch(2026, 12, 7)), NOW);
    expect(text).toBe(text.toUpperCase());
    expect(text).toContain('7');
  });

  it('reads a header date, and null when it is missing or unreadable', () => {
    expect(parseBackupDate('2026-12-07T09:30:00.000Z')?.toISOString()).toBe('2026-12-07T09:30:00.000Z');
    expect(parseBackupDate(null)).toBeNull();
    expect(parseBackupDate('not a date')).toBeNull();
  });
});

describe('formatBackupSize', () => {
  it('writes bytes, whole kilobytes and megabytes with one decimal', () => {
    expect(formatBackupSize(812)).toBe('812 B');
    expect(formatBackupSize(48 * 1024)).toBe('48 KB');
    expect(formatBackupSize(3.2 * 1024 * 1024)).toBe('3.2 MB');
  });
});

describe('summarizeBackupSetting', () => {
  it('shows the frequency while on, and Off with the flag when off', () => {
    expect(summarizeBackupSetting({ isEnabled: true, frequency: 'weekly', lastRunAt: null })).toEqual({ value: 'Weekly', isOff: false });
    expect(summarizeBackupSetting({ isEnabled: false, frequency: 'daily', lastRunAt: null })).toEqual({ value: 'Off', isOff: true });
  });
});
