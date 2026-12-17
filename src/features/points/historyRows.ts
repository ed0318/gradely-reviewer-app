import type { PointTransaction } from '@/api/points';
import type { IconName } from '@/components/Icon';
import { SERVER_TIME_ZONE } from '@/lib/manilaDay';
import { formatPoints } from '@/lib/pointUnits';
import type { Pagination } from '@/api/client';
import type { PagingSummary } from '@/lib/paging';
import { isEarnPointsOn } from './earnPointsSwitch';
import { describePoints, readDateParts } from './pointWords';
import { describeClawbackTitle, describePurchaseCoveredDebt, describeRefundTitle, NO_POINTS_CHANGED } from './refundWords';

/** The empty Points history; "ads" is named only while Earn points is on. */
export function describeEmptyHistory(isEarnOn: boolean = isEarnPointsOn): string {
  return `No points history yet. Your purchases, ${isEarnOn ? 'ads, ' : ''}sent and received points, and exams show up here.`;
}

/** One row of Points history, ready to draw: "Exam name · 30 items", when, and a signed amount. */
export type HistoryRow = {
  id: number;
  title: string;
  when: string;
  /** "+280" or "−7.5", with a real minus sign; "0" with no sign for a row that changed nothing. */
  amount: string;
  /** Points in (a purchase, a transfer in, an adjustment up) draw green. */
  isGain: boolean;
  /** The row's leading glyph: decorative, the spoken label carries the words. */
  icon: IconName;
  /** For a screen reader: "Bought 280 points, Nov 8, 4:45 PM, plus 280 points". */
  spokenLabel: string;
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * "Today · 20:06", "Nov 21 · 08:30", and the year only for another year. The
 * server stores UTC; this shows Manila's, whatever zone the phone is in (or `timeZone`, for tests). `now` is the
 * server's time, so "Today" is Manila's day.
 */
export function formatHistoryWhen(isoTime: string | null, now: Date, timeZone: string = SERVER_TIME_ZONE): string {
  if (!isoTime) return '';
  const at = new Date(isoTime);
  if (Number.isNaN(at.getTime())) return '';
  const then = readDateParts(at, timeZone);
  const today = readDateParts(now, timeZone);
  const clock = `${String(then.hour).padStart(2, '0')}:${String(then.minute).padStart(2, '0')}`;
  const isToday = then.year === today.year && then.month === today.month && then.day === today.day;
  const day = isToday ? 'Today' : `${MONTHS[then.month - 1]} ${then.day}${then.year === today.year ? '' : `, ${then.year}`}`;
  return `${day} · ${clock}`;
}

function describeItems(itemCount: number | null): string {
  if (itemCount === null) return '';
  return `${itemCount} ${itemCount === 1 ? 'item' : 'items'}`;
}

const DELETED_ACCOUNT = 'a deleted account';

function buildTitle(transaction: PointTransaction): string {
  const points = describePoints(Math.abs(transaction.units));
  switch (transaction.type) {
    case 'purchase':
      return describePurchaseCoveredDebt(transaction.units, transaction.balanceAfterUnits) ?? `Bought ${points}`;
    case 'refund':
      return describeRefundTitle(transaction.refundedPurchaseUnits);
    case 'transfer_clawback':
      return describeClawbackTitle(transaction.counterpartyName);
    case 'adjustment':
      return 'Points adjustment';
    case 'ad_reward':
      return 'Watched an ad';
    case 'welcome_bonus':
      return 'Welcome points';
    case 'education_level_change':
      return 'Education level change';
    case 'transfer_out':
      return `Sent to ${transaction.counterpartyName ?? DELETED_ACCOUNT}`;
    case 'transfer_in':
      return `Received from ${transaction.counterpartyName ?? DELETED_ACCOUNT}`;
    case 'exam_charge': {
      const items = describeItems(transaction.itemCount);
      const name = transaction.examName ?? 'Exam';
      return items ? `${name} · ${items}` : name;
    }
    // A type from a newer server: still a row, with its signed amount.
    default:
      return 'Points update';
  }
}

function pickIcon(type: string): IconName {
  switch (type) {
    case 'exam_charge':
      return 'fileCheck';
    case 'education_level_change':
      return 'level';
    case 'ad_reward':
      return 'play';
    case 'transfer_out':
      return 'sendOut';
    case 'transfer_in':
      return 'receiveIn';
    case 'adjustment':
      return 'info';
    case 'refund':
    case 'transfer_clawback':
      return 'refresh';
    default:
      return 'points';
  }
}

export function buildHistoryRow(transaction: PointTransaction, now: Date, timeZone: string = SERVER_TIME_ZONE): HistoryRow {
  const isGain = transaction.units > 0;
  const isZero = transaction.units === 0;
  const points = formatPoints(Math.abs(transaction.units));
  const when = formatHistoryWhen(transaction.createdAt, now, timeZone);
  const title = buildTitle(transaction);
  return {
    id: transaction.id,
    title,
    when,
    amount: isZero ? points : `${isGain ? '+' : '−'}${points}`,
    isGain,
    icon: pickIcon(transaction.type),
    spokenLabel: `${title}, ${when}, ${isZero ? NO_POINTS_CHANGED : `${isGain ? 'plus' : 'minus'} ${describePoints(Math.abs(transaction.units))}`}`,
  };
}

/** The pager's numbers from the server's own paging (it decides the page, so "Page X of Y" is never guessed). */
export function describeServerPaging(pagination: Pagination | null): PagingSummary {
  if (!pagination || pagination.total === 0) {
    return { pageIndex: 0, pageCount: 1, offset: 0, hasPrevious: false, hasNext: false, rangeText: '0 of 0' };
  }
  const pageCount = Math.max(1, pagination.lastPage);
  const pageIndex = Math.min(Math.max(0, pagination.currentPage - 1), pageCount - 1);
  return {
    pageIndex,
    pageCount,
    offset: (pagination.from ?? 1) - 1,
    hasPrevious: pageIndex > 0,
    hasNext: pageIndex < pageCount - 1,
    rangeText: `${pagination.from ?? 0}–${pagination.to ?? 0} of ${pagination.total}`,
  };
}

/** "22 entries", or "3 found" while a filter is typed. */
export function describeHistoryCount(total: number, isFiltered: boolean): string {
  return isFiltered ? `${total} found` : `${total} ${total === 1 ? 'entry' : 'entries'}`;
}
