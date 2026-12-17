import { requestList, requestResult, type Pagination } from './client';

/** Points are integer units (1 point = 4 units; an exam item costs 1 unit, 0.25 points). */

export type ExamChargeRequest = {
  /** A UUID made once per exam or retake and reused on every retry, so a retry never charges twice. */
  idempotencyKey: string;
  examName: string;
  itemCount: number;
  /** The caller's abort, e.g. when the screen closes. The key stays valid, so a later retry is safe. */
  signal?: AbortSignal;
};

export type ExamCharge = {
  /** The server's ledger row id. The local `exam_attempts.charge_id` is the idempotency key, not this. */
  transactionId: number;
  idempotencyKey: string;
  examName: string;
  itemCount: number;
  unitsCharged: number;
  balanceUnits: number;
  /** What the server says can be sent after this charge (absent from an older server). */
  sendableUnits?: number;
  /** True when the server had already charged this key and answered with the first result. */
  isReplay: boolean;
  chargedAt: string | null;
};

type ExamChargePayload = {
  charge_id: number;
  idempotency_key: string;
  exam_name: string;
  item_count: number;
  units_charged: number;
  balance_units: number;
  sendable_units?: number;
  is_replay: boolean;
  charged_at: string | null;
};

/**
 * Charges for an exam before it is built. Throws `ApiError` with code
 * `insufficient_points` (402) when the balance is short, and `OfflineError`
 * when the server could not be reached: no exam is made offline.
 */
export async function chargeExam(charge: ExamChargeRequest): Promise<ExamCharge> {
  const payload = await requestResult<ExamChargePayload>('/exams/charge', {
    method: 'POST',
    body: { idempotency_key: charge.idempotencyKey, exam_name: charge.examName, item_count: charge.itemCount },
    signal: charge.signal,
  });
  return {
    transactionId: payload.charge_id,
    idempotencyKey: payload.idempotency_key,
    examName: payload.exam_name,
    itemCount: payload.item_count,
    unitsCharged: payload.units_charged,
    balanceUnits: payload.balance_units,
    sendableUnits: payload.sendable_units,
    isReplay: payload.is_replay,
    chargedAt: payload.charged_at,
  };
}

export type KnownPointTransactionType = 'purchase' | 'exam_charge' | 'adjustment' | 'refund' | 'ad_reward' | 'ad_bonus' | 'transfer_out' | 'transfer_in' | 'transfer_clawback' | 'welcome_bonus' | 'education_level_change';

/** The server may add types the app has not heard of; history draws those as a plain "Points update". */
export type PointTransactionType = KnownPointTransactionType | (string & {});

export type PointTransaction = {
  id: number;
  type: PointTransactionType;
  /** Signed: negative for a charge or a take-back; a refund row can be 0 when the whole pack had been sent on. */
  units: number;
  balanceAfterUnits: number;
  examName: string | null;
  itemCount: number | null;
  /** The other account of a sent, received or taken-back row: "Ben C.", or null for a deleted account. */
  counterpartyName: string | null;
  /** On a `refund` row only: the refunded pack's size in units. Null on every other row, and from a server that does not send it. */
  refundedPurchaseUnits: number | null;
  createdAt: string | null;
};

type PointTransactionPayload = {
  id: number;
  type: PointTransactionType;
  units: number;
  balance_after_units: number;
  exam_name: string | null;
  item_count: number | null;
  counterparty_name?: string | null;
  refunded_purchase_units?: number | null;
  created_at: string | null;
};

export type PointTransactionQuery = {
  page: number;
  search?: string;
  sort?: 'newest' | 'oldest';
  perPage?: number;
  signal?: AbortSignal;
};

export const POINTS_HISTORY_PAGE_SIZE = 10;

/** Points history, 10 a page by default, searchable by exam or counterparty name. */
export async function listPointTransactions(query: PointTransactionQuery): Promise<{ transactions: PointTransaction[]; pagination: Pagination | null }> {
  const { results, pagination } = await requestList<PointTransactionPayload>('/points/transactions', {
    query: {
      page: query.page,
      per_page: query.perPage ?? POINTS_HISTORY_PAGE_SIZE,
      search: query.search?.trim(),
      sort: query.sort ?? 'newest',
    },
    signal: query.signal,
  });
  return {
    transactions: results.map((transaction) => ({
      id: transaction.id,
      type: transaction.type,
      units: transaction.units,
      balanceAfterUnits: transaction.balance_after_units,
      examName: transaction.exam_name,
      itemCount: transaction.item_count,
      counterpartyName: transaction.counterparty_name ?? null,
      refundedPurchaseUnits: transaction.refunded_purchase_units ?? null,
      createdAt: transaction.created_at,
    })),
    pagination,
  };
}
