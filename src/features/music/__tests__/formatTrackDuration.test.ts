import { describe, expect, it } from 'vitest';
import { formatTrackDuration } from '../formatTrackDuration';

describe('a track length', () => {
  it('reads m:ss, with the seconds always two digits', () => {
    expect(formatTrackDuration(192_000)).toBe('3:12');
    expect(formatTrackDuration(240_000)).toBe('4:00');
    expect(formatTrackDuration(65_000)).toBe('1:05');
    expect(formatTrackDuration(9_000)).toBe('0:09');
  });

  it('rounds to the nearest second', () => {
    expect(formatTrackDuration(163_600)).toBe('2:44');
    expect(formatTrackDuration(240_100)).toBe('4:00');
    expect(formatTrackDuration(59_600)).toBe('1:00');
    expect(formatTrackDuration(59_400)).toBe('0:59');
  });

  it('reads h:mm:ss from an hour on', () => {
    expect(formatTrackDuration(3_600_000)).toBe('1:00:00');
    expect(formatTrackDuration(3_599_400)).toBe('59:59');
    expect(formatTrackDuration(3_727_000)).toBe('1:02:07');
    expect(formatTrackDuration(36_000_000)).toBe('10:00:00');
  });

  it('is nothing when the length is not known or not a real length', () => {
    for (const value of [undefined, 0, -5, Number.NaN, Number.POSITIVE_INFINITY, 300]) expect(formatTrackDuration(value)).toBeNull();
  });
});
