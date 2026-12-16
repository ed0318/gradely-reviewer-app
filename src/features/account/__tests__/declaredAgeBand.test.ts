import { describe, expect, it } from 'vitest';
import { bandOn } from '../declaredAgeBand';
import { listBirthMonthOptions, listBirthYearOptions } from '../birthMonthOptions';

/** 16 Dec 2026, midday in Manila. */
const TODAY = Date.parse('2026-12-16T04:00:00Z');

describe('bandOn: the worked examples in the spec (today = 16 Dec 2026, Manila)', () => {
  it.each([
    ['Nov 2015', 2015, 11, 'eleven_to_twelve'],
    ['Dec 2015', 2015, 12, 'under_11'],
    ['Nov 2013', 2013, 11, 'thirteen_plus'],
    ['Dec 2013', 2013, 12, 'eleven_to_twelve'],
    ['Jan 2016', 2016, 1, 'under_11'],
    ['Jan 1990', 1990, 1, 'thirteen_plus'],
  ] as const)('%s is %s', (_label, year, month, band) => {
    expect(bandOn(year, month, TODAY)).toBe(band);
  });
});

describe('bandOn: the month boundary', () => {
  it('refuses Nov 2015 at 30 Nov 2026 23:59 Manila and accepts it at 1 Dec 2026 00:00 Manila (16:00 UTC)', () => {
    expect(bandOn(2015, 11, Date.parse('2026-11-30T15:59:00Z'))).toBe('under_11');
    expect(bandOn(2015, 11, Date.parse('2026-11-30T16:00:00Z'))).toBe('eleven_to_twelve');
  });

  it('moves a Dec 2013 birth to thirteen_plus on 1 Jan 2027 Manila, not before', () => {
    expect(bandOn(2013, 12, Date.parse('2026-12-31T15:59:00Z'))).toBe('eleven_to_twelve');
    expect(bandOn(2013, 12, Date.parse('2026-12-31T16:00:00Z'))).toBe('thirteen_plus');
  });

  it('reads the calendar in Manila whatever the phone zone: 31 Dec 17:00 UTC is already January there', () => {
    expect(bandOn(2015, 12, Date.parse('2026-12-31T17:00:00Z'))).toBe('eleven_to_twelve');
  });
});

describe('the Month and Year lists', () => {
  it('stop at this Manila year, newest first', () => {
    const years = listBirthYearOptions(TODAY);
    expect(years[0].id).toBe('2026');
    expect(years[1].id).toBe('2025');
  });

  it('offer only the months up to now in this year, and all twelve in another or with no year yet', () => {
    const june = Date.parse('2026-06-16T04:00:00Z');
    expect(listBirthMonthOptions(2026, june).map((option) => option.label)).toEqual(['January', 'February', 'March', 'April', 'May', 'June']);
    expect(listBirthMonthOptions(2025, june)).toHaveLength(12);
    expect(listBirthMonthOptions(null, june)).toHaveLength(12);
  });
});
