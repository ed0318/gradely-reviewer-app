import type { MockContext } from './mockServer';
import type { MockTransaction, MockUser } from './mockState';

/**
 * The dummy server's ledger rule, as reviewer-api's point ledger will apply it
 * (docs/specs/reviewer-points-themes.md, Finance rules). Two numbers move with
 * every row: the balance (everything spendable on exams) and the sendable part
 * of it, which only bought points add to.
 *
 * Invariant after every row: 0 <= sendable <= balance.
 */
export type LedgerBucket = { balanceUnits: number; sendableUnits: number };

type LedgerType = MockTransaction['type'];

/**
 * The balance and sendable amount after one row. `units` is signed.
 *
 * - purchase: both go up.
 * - ad_reward, ad_bonus, transfer_in, adjustment up: only the balance goes up (ad points
 *   and received points can never be sent).
 * - transfer_out: both go down.
 * - exam_charge, adjustment down, refund: the balance goes down and sendable is
 *   capped at the new balance, so non-sendable points are spent first.
 */
export function applyLedgerRule(before: LedgerBucket, type: LedgerType, units: number): LedgerBucket {
  const balanceUnits = before.balanceUnits + units;
  if (type === 'purchase') return { balanceUnits, sendableUnits: before.sendableUnits + units };
  if (type === 'transfer_out') return { balanceUnits, sendableUnits: before.sendableUnits + units };
  if (units >= 0) return { balanceUnits, sendableUnits: before.sendableUnits };
  return { balanceUnits, sendableUnits: Math.min(before.sendableUnits, balanceUnits) };
}

export type LedgerEntry = {
  type: LedgerType;
  /** Signed. */
  units: number;
  idempotencyKey?: string | null;
  examName?: string | null;
  itemCount?: number | null;
  counterpartyId?: string | null;
};

/** Writes one ledger row and moves the user's balance and sendable amount with it. */
export function appendLedgerRow(context: MockContext, user: MockUser, entry: LedgerEntry): MockTransaction {
  const after = applyLedgerRule({ balanceUnits: user.balanceUnits, sendableUnits: user.sendableUnits }, entry.type, entry.units);
  user.balanceUnits = after.balanceUnits;
  user.sendableUnits = after.sendableUnits;
  const row: MockTransaction = {
    id: context.state.nextTransactionId++,
    userId: user.id,
    type: entry.type,
    units: entry.units,
    balanceAfterUnits: after.balanceUnits,
    sendableAfterUnits: after.sendableUnits,
    idempotencyKey: entry.idempotencyKey ?? null,
    examName: entry.examName ?? null,
    itemCount: entry.itemCount ?? null,
    counterpartyId: entry.counterpartyId ?? null,
    createdAt: context.now().toISOString(),
  };
  context.state.transactions.push(row);
  return row;
}
