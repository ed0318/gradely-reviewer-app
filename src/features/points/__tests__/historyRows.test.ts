import { describe, expect, it } from 'vitest';
import type { PointTransaction } from '@/api/points';
import { buildHistoryRow, describeHistoryCount, describeServerPaging, formatHistoryWhen } from '../historyRows';

const MANILA = 'Asia/Manila';
const NOW = new Date('2026-11-23T14:00:00Z'); // 22:00 on Nov 23 in Manila

const chargeRow: PointTransaction = { id: 21, type: 'exam_charge', units: -30, balanceAfterUnits: 568, examName: 'Numerical drill #5', itemCount: 30, counterpartyName: null, refundedPurchaseUnits: null, createdAt: '2026-11-23T20:06:00+08:00' };

describe('points history rows', () => {
  it('draws an exam charge as "Exam name · 30 items", today, with a minus', () => {
    expect(buildHistoryRow(chargeRow, NOW, MANILA)).toMatchObject({ title: 'Numerical drill #5 · 30 items', when: 'Today · 20:06', amount: '−7.5', isGain: false });
  });

  it('draws a purchase as "Bought 280 points" in green with a plus', () => {
    const row = buildHistoryRow({ id: 9, type: 'purchase', units: 1_120, balanceAfterUnits: 2_000, examName: null, itemCount: null, counterpartyName: null, refundedPurchaseUnits: null, createdAt: '2026-11-08T16:45:00+08:00' }, NOW, MANILA);
    expect(row).toMatchObject({ title: 'Bought 280 points', when: 'Nov 8 · 16:45', amount: '+280', isGain: true });
    expect(row.spokenLabel).toBe('Bought 280 points, Nov 8 · 16:45, plus 280 points');
  });

  it('draws quarter points exactly, and a single item in the singular', () => {
    expect(buildHistoryRow({ ...chargeRow, units: -1, itemCount: 1 }, NOW, MANILA)).toMatchObject({ title: 'Numerical drill #5 · 1 item', amount: '−0.25' });
  });

  it('names adjustments and refunds, signed by their units', () => {
    expect(buildHistoryRow({ ...chargeRow, type: 'adjustment', units: 8, examName: null, itemCount: null }, NOW, MANILA)).toMatchObject({ title: 'Points adjustment', amount: '+2', isGain: true });
    expect(buildHistoryRow({ ...chargeRow, type: 'refund', units: 30, examName: null, itemCount: null }, NOW, MANILA)).toMatchObject({ title: 'Purchase refunded', amount: '+7.5' });
  });

  it('names the new-account grant "Welcome points", a gain of 10 points', () => {
    expect(buildHistoryRow({ ...chargeRow, type: 'welcome_bonus', units: 40, examName: null, itemCount: null }, NOW, MANILA)).toMatchObject({ title: 'Welcome points', amount: '+10', isGain: true });
  });

  it('names a send and a receipt after the other account, and a deleted one plainly', () => {
    const sent: PointTransaction = { ...chargeRow, type: 'transfer_out', units: -200, examName: null, itemCount: null, counterpartyName: 'Ben C.' };
    expect(buildHistoryRow(sent, NOW, MANILA)).toMatchObject({ title: 'Sent to Ben C.', amount: '−50', isGain: false, icon: 'sendOut' });
    expect(buildHistoryRow(sent, NOW, MANILA).spokenLabel).toBe('Sent to Ben C., Today · 20:06, minus 50 points');
    const received: PointTransaction = { ...sent, type: 'transfer_in', units: 200, counterpartyName: 'Ana R.' };
    expect(buildHistoryRow(received, NOW, MANILA)).toMatchObject({ title: 'Received from Ana R.', amount: '+50', isGain: true, icon: 'receiveIn' });
    expect(buildHistoryRow({ ...sent, counterpartyName: null }, NOW, MANILA).title).toBe('Sent to a deleted account');
  });

  it('shows the year only for another year, and nothing for a missing time', () => {
    expect(formatHistoryWhen('2025-12-31T23:30:00Z', NOW, MANILA)).toBe('Jan 1 · 07:30');
    expect(formatHistoryWhen('2025-06-01T00:00:00Z', NOW, MANILA)).toBe('Jun 1, 2025 · 08:00');
    expect(formatHistoryWhen(null, NOW, MANILA)).toBe('');
  });
});

describe('refund rows (final Copy)', () => {
  const base: PointTransaction = { ...chargeRow, examName: null, itemCount: null };

  it('names the refunded purchase by its size, and plainly when the server did not send it', () => {
    expect(buildHistoryRow({ ...base, type: 'refund', units: -240, refundedPurchaseUnits: 400 }, NOW, MANILA)).toMatchObject({ title: 'Purchase refunded · 100 points', amount: '−60', isGain: false, icon: 'refresh' });
    expect(buildHistoryRow({ ...base, type: 'refund', units: -240, refundedPurchaseUnits: 480 }, NOW, MANILA).title).toBe('Purchase refunded · 120 points');
    expect(buildHistoryRow({ ...base, type: 'refund', units: -240 }, NOW, MANILA).title).toBe('Purchase refunded');
  });

  it('draws a refund of 0 as "0", with no sign and not green, and says "no points changed" aloud', () => {
    const row = buildHistoryRow({ ...base, type: 'refund', units: 0, refundedPurchaseUnits: 200 }, NOW, MANILA);
    expect(row).toMatchObject({ title: 'Purchase refunded · 50 points', amount: '0', isGain: false });
    expect(row.spokenLabel).toBe('Purchase refunded · 50 points, Today · 20:06, no points changed');
  });

  it('draws a taken-back row with the sender, quarter points exact, and the unit word by size', () => {
    const clawback: PointTransaction = { ...base, type: 'transfer_clawback', units: -419, counterpartyName: 'Ana R.' };
    const big = buildHistoryRow(clawback, NOW, MANILA);
    expect(big).toMatchObject({ title: 'Taken back · purchase by Ana R. was refunded', amount: '−104.75', isGain: false, icon: 'refresh' });
    expect(big.spokenLabel).toBe('Taken back · purchase by Ana R. was refunded, Today · 20:06, minus 104.75 points');
    expect(buildHistoryRow({ ...clawback, units: -1 }, NOW, MANILA)).toMatchObject({ amount: '−0.25' });
    expect(buildHistoryRow({ ...clawback, units: -4 }, NOW, MANILA).spokenLabel).toContain('minus 1 point');
    expect(buildHistoryRow({ ...clawback, units: -160, counterpartyName: null }, NOW, MANILA).title).toBe('Taken back · purchase by a deleted account was refunded');
  });

  it('says what a purchase covered when the balance was below zero before it (R6 and the spec examples)', () => {
    const bought = (units: number, balanceAfterUnits: number) => buildHistoryRow({ ...base, type: 'purchase', units, balanceAfterUnits }, NOW, MANILA);
    // At −120 units, buys 50 points (200 units), ends at 80.
    expect(bought(200, 80)).toMatchObject({ title: 'Bought 50 points · 30 points covered what was below zero', amount: '+50', isGain: true });
    // At −61 units, ends at 139: 61 units = 15.25 points.
    expect(bought(200, 139).title).toBe('Bought 50 points · 15.25 points covered what was below zero');
    // At −300 units, ends at −100: the whole pack covered.
    expect(bought(200, -100).title).toBe('Bought 50 points · 50 points covered what was below zero');
    // Not below zero before: the plain title.
    expect(bought(200, 200).title).toBe('Bought 50 points');
    expect(bought(200, 500).title).toBe('Bought 50 points');
  });

  it('still draws an unknown future type as "Points update"', () => {
    expect(buildHistoryRow({ ...base, type: 'something_new', units: -8 }, NOW, MANILA)).toMatchObject({ title: 'Points update', amount: '−2' });
  });
});

describe('history paging and counts', () => {
  it('reads the page from the server: "Page 2 of 3 · 11–20 of 21"', () => {
    expect(describeServerPaging({ total: 21, perPage: 10, currentPage: 2, lastPage: 3, from: 11, to: 20 })).toEqual({
      pageIndex: 1,
      pageCount: 3,
      offset: 10,
      hasPrevious: true,
      hasNext: true,
      rangeText: '11–20 of 21',
    });
  });

  it('has no Prev on the first page and no Next on the last', () => {
    expect(describeServerPaging({ total: 21, perPage: 10, currentPage: 1, lastPage: 3, from: 1, to: 10 })).toMatchObject({ hasPrevious: false, hasNext: true });
    expect(describeServerPaging({ total: 21, perPage: 10, currentPage: 3, lastPage: 3, from: 21, to: 21 })).toMatchObject({ hasPrevious: true, hasNext: false, rangeText: '21–21 of 21' });
  });

  it('is "0 of 0" on one page when nothing matches or nothing has loaded', () => {
    expect(describeServerPaging({ total: 0, perPage: 10, currentPage: 1, lastPage: 1, from: null, to: null })).toMatchObject({ pageCount: 1, rangeText: '0 of 0', hasNext: false });
    expect(describeServerPaging(null).rangeText).toBe('0 of 0');
  });

  it('counts entries, or matches while filtered', () => {
    expect(describeHistoryCount(21, false)).toBe('21 entries');
    expect(describeHistoryCount(1, false)).toBe('1 entry');
    expect(describeHistoryCount(4, true)).toBe('4 found');
  });
});
