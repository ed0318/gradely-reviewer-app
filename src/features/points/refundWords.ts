import { formatPoints, pointWord, UNITS_PER_POINT } from '@/lib/pointUnits';
import { describePoints } from './pointWords';

/**
 * Everything the app says about a refund and a balance below zero, in one file so a copy change touches one place.
 * Words are the final wording in the spec's Copy section (reviewer-refund-clawback.md, T5). Every amount goes
 * through `describePoints` with the amount's ABSOLUTE value, so the unit word follows the size, never the sign
 * ("minus 1 point", not "−1 points"), and quarter points read right ("104.75 points", "0.25 points").
 */

const DELETED_ACCOUNT = 'a deleted account';

/** True only for a balance the server has reported below zero. An unknown balance (null) is not. */
export function isBalanceBelowZero(balanceUnits: number | null): boolean {
  return balanceUnits !== null && balanceUnits < 0;
}

/** points.history.row.refund: the refunded pack's size, or just "Purchase refunded" when the server did not send it. */
export function describeRefundTitle(refundedPurchaseUnits: number | null): string {
  return refundedPurchaseUnits === null ? 'Purchase refunded' : `Purchase refunded · ${describePoints(refundedPurchaseUnits)}`;
}

/** points.history.row.transferClawback. `name` is the other account as the server wrote it, or null. */
export function describeClawbackTitle(counterpartyName: string | null): string {
  return `Taken back · purchase by ${counterpartyName ?? DELETED_ACCOUNT} was refunded`;
}

/**
 * points.history.row.purchaseCoveredDebt: a purchase made while the balance was below zero. `before` is the balance
 * before the row (`balanceAfterUnits − units`); the part of the pack that covered it is `min(units, −before)`.
 * Null when the balance was not below zero, so the row keeps its plain "Bought …" title.
 */
export function describePurchaseCoveredDebt(units: number, balanceAfterUnits: number): string | null {
  const before = balanceAfterUnits - units;
  if (before >= 0) return null;
  const covered = Math.min(units, -before);
  return `Bought ${describePoints(units)} · ${describePoints(covered)} covered what was below zero`;
}

/** points.history.spoken.noChange: the tail of a row that changed nothing (a refund of a pack that was entirely sent on). */
export const NO_POINTS_CHANGED = 'no points changed';

/** points.balance.negativeNote: replaces the "you can send" line under the balance. */
export const BELOW_ZERO_NOTE = 'Below zero after a refund. Points you buy cover it first.';

/**
 * points.balance.negativeSpoken for a balance below zero ("Minus 40.25 points. Below zero after a refund. …"); the
 * plain amount otherwise. `{abs}` is the amount without its sign, with its own unit word ("Minus 1 point").
 */
export function describeBalanceSpoken(balanceUnits: number): string {
  if (!isBalanceBelowZero(balanceUnits)) return describePoints(balanceUnits);
  return `Minus ${describePoints(Math.abs(balanceUnits))}`;
}

/** exams.notEnough.negativeReason: a line under the Not enough points sheet's title when the balance is below zero. */
export const BELOW_ZERO_EXAM_REASON = 'Your balance is below zero after a refund, so you cannot create exams yet. Points you buy cover it first.';

/** send.reason.negativeBalance: why Send is off, in place of "You have no points to send. Only points you buy can be sent." */
export const BELOW_ZERO_SEND_REASON = 'You cannot send points while your balance is below zero. Points you buy cover it first.';

/** The low-points notification when the balance is below zero. Not in the Copy section: the app's own words, same vocabulary. */
export const BELOW_ZERO_ALERT_TITLE = 'Your balance is below zero';
export const BELOW_ZERO_ALERT_BODY = 'Points were taken back after a refund. Points you buy cover it first.';

/**
 * points.buy.belowZeroNote (T6 issue M1, wording by copywriter 12 Dec): on the Buy screen before the pay button, so a
 * buyer sees the amount below zero and what a purchase does to it. The unit word follows the size, not the sign. The
 * amount is said once, so no verb has to agree with it: "−1 point", "−0.25 points", "−30 points", "−40.25 points".
 */
export function describeBuyBelowZeroNote(balanceUnits: number): string {
  const absolute = Math.abs(balanceUnits);
  return `Your balance is ${formatPoints(balanceUnits)} ${pointWord(absolute / UNITS_PER_POINT)} after a refund. Points you buy cover it first.`;
}

/** send.how.4 (T6): replaces "Sent points cannot be taken back." */
export const SEND_HOW_REFUND_RULE = 'If your purchase is refunded, points you sent from it are taken back.';

/** send.confirm.warning (T6): replaces "Points cannot be taken back once sent." `name` is as in the confirm title. */
export function describeSendRefundWarning(name: string): string {
  return `You cannot undo a send. If your purchase is refunded, we take these points back from ${name} and tell them the purchase was refunded.`;
}
