import { describe, expect, it } from 'vitest';
import type { AdStatus } from '@/api/pointAds';
import type { PointPack } from '@/api/purchases';
import { describeCheapestPrice, findCheapestPack } from '../cheapestPack';
import { describeBuyRow, describeEarnRow, describeSendable, describeSendRow } from '../hubView';
import { describePoints, floorToWholePoints, formatClockTime } from '../pointWords';

const MANILA = 'Asia/Manila';
const pack = (id: number, points: number, pesos: number): PointPack => ({ id, storeProductId: `p${points}`, points, units: points * 4, priceCentavos: pesos * 100 });
const STATUS: AdStatus = { enabled: true, reason: null, unitsPerAd: 4, adsPerWindow: 7, windowHours: 12, adsLeft: 4, nextSlotAt: '2026-12-07T04:00:00Z', canWatch: true, balanceUnits: 568, sendableUnits: 568, bonus: null };

describe('point words', () => {
  it('says "point" only for exactly 1 and "points" otherwise', () => {
    expect(describePoints(4)).toBe('1 point');
    expect(describePoints(1)).toBe('0.25 points');
    expect(describePoints(30)).toBe('7.5 points');
    expect(describePoints(0)).toBe('0 points');
    expect(describePoints(568)).toBe('142 points');
  });

  it('sends whole points only, rounding down', () => {
    expect(floorToWholePoints(382)).toBe(95);
    expect(floorToWholePoints(3)).toBe(0);
    expect(floorToWholePoints(-4)).toBe(0);
  });

  it('writes the clock time of an instant in the given zone', () => {
    expect(formatClockTime('2026-12-07T04:00:00Z', MANILA)).toBe('12:00 PM');
    expect(formatClockTime('2026-12-07T16:00:00Z', MANILA)).toBe('12:00 AM');
    expect(formatClockTime('2026-12-07T07:05:00Z', MANILA)).toBe('3:05 PM');
    expect(formatClockTime(null)).toBe('');
  });
});

describe('the Points tab', () => {
  it('says how much can be sent, and why when none can', () => {
    expect(describeSendable(382)).toBe('You can send up to 95 points');
    expect(describeSendable(4)).toBe('You can send up to 1 point');
    expect(describeSendable(3)).toBe('You have no points to send. Only points you buy can be sent.');
    expect(describeSendable(null)).toBeNull();
    expect(describeSendRow(3)).toBe('Buy points to send');
    expect(describeSendRow(568)).toBe('To anyone with a Gradely Reviewer account');
  });

  it('draws the Earn row from the ad status, and not at all when ads are off', () => {
    expect(describeEarnRow(STATUS, false)).toMatchObject({ subtitle: 'Watch an ad · +1 point', detail: '4 of 7 ads left', accessibilityLabel: 'Earn points. Watch an ad to earn 1 point. 4 of 7 ads left.' });
    expect(describeEarnRow({ ...STATUS, adsLeft: 0, reason: 'window_cap' }, false, MANILA)).toMatchObject({ detail: 'Next ad at 12:00 PM', accessibilityLabel: 'Earn points. Watch an ad to earn 1 point. Next ad at 12:00 PM.' });
    // Never a constant for the amount: 2 units is 0.5 points, and the hub row never shows the bonus.
    const half = describeEarnRow({ ...STATUS, unitsPerAd: 2, adsPerWindow: 10, adsLeft: 7, bonus: { adsRequired: 100, bonusUnits: 20, periodHours: 120, adsCounted: 37 } }, false);
    expect(half).toMatchObject({ subtitle: 'Watch an ad · +0.5 points', detail: '7 of 10 ads left' });
    expect(JSON.stringify(half)).not.toContain('Bonus');
    expect(describeEarnRow(STATUS, true)?.detail).toBe('Needs the internet');
    expect(describeEarnRow({ ...STATUS, enabled: false }, false)).toBeNull();
    expect(describeEarnRow(null, false)).toMatchObject({ subtitle: 'Watch an ad', detail: null, accessibilityLabel: 'Earn points. Watch an ad.' });
  });
});

describe('the cheapest pack', () => {
  const packs = [pack(1, 50, 49), pack(2, 120, 99), pack(3, 200, 149), pack(4, 375, 249)];

  it('is the lowest price, whatever the order, from the data', () => {
    expect(findCheapestPack(packs)?.points).toBe(50);
    expect(findCheapestPack([...packs].reverse())?.points).toBe(50);
    expect(describeCheapestPrice(packs)).toBe('₱49');
    expect(describeCheapestPrice([pack(9, 100, 39), pack(10, 300, 149)])).toBe('₱39');
  });

  it('is null with no packs, and the Buy row then leaves the price out', () => {
    expect(findCheapestPack([])).toBeNull();
    expect(describeCheapestPrice([])).toBeNull();
    expect(describeBuyRow(null)).toBeNull();
    expect(describeBuyRow('₱49')).toBe('From ₱49');
  });
});
