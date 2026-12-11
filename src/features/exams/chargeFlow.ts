import { ApiError, OfflineError, RequestCancelledError, type ApiErrorCode } from '@/api/errors';

/**
 * The charge flow's state machine, with no database, network or screen in it.
 *
 * An attempt is saved as `charging` first, carrying its idempotency key. This
 * module then asks the server to charge under that key and decides what the
 * answer means:
 *
 * - charged: take the balance, copy the questions in, the attempt is ready.
 * - 402: nothing was charged. Drop the local attempt.
 * - the attempt is gone or no longer charging (another run settled it): send
 *   nothing, report `gone` or `settled`.
 * - never sent: the server is probed first. Unreachable: nothing is counted,
 *   marked or sent, the attempt waits. Reachable: the topic is counted again,
 *   the attempt is marked as sent, then the request goes out. Only a request
 *   tried after that counts as sent, and from then on keeps its saved count
 *   (a retry sends the same body under the same key, with no probe).
 * - the topic is deleted, or has no questions left, and no request was ever
 *   sent: nothing is charged, the attempt is dropped (`topic_gone`, `topic_empty`).
 * - `idempotency_key_reused`: the server holds this key with another body. We
 *   cannot tell whether it charged, so the attempt is KEPT, marked unconfirmed
 *   (never retried, never built) and the student is pointed to the points
 *   history (`unconfirmed`). The student removes it from the exam's detail.
 * - no answer (offline, timeout, a server error): the server may or may not
 *   have charged, so the attempt stays `charging`. Running it again later sends
 *   the SAME key, and the server answers with its first result instead of
 *   charging twice.
 *
 * The ports are what touches the world; tests give it fakes.
 */

export type PendingCharge = {
  attemptId: string;
  /** The idempotency key: made once, saved with the attempt, reused on every retry. */
  chargeId: string;
  examName: string;
  itemCount: number;
};

/** What an attempt is, read just before settling it. */
export type AttemptCheck =
  /** The attempt no longer exists (deleted, or its exam was). */
  | { kind: 'gone' }
  /** The attempt is no longer `charging`: another run built it. */
  | { kind: 'settled' }
  /** `itemCount`: the saved count. `isSent`: a request was already tried under its key, so the count may not change. */
  | { kind: 'charging'; itemCount: number; isSent: boolean };

/** What to send for an attempt never sent, decided just before the request. */
export type PreparedCharge =
  | { kind: 'send'; itemCount: number }
  | { kind: 'topic_empty' }
  | { kind: 'topic_gone' }
  /** The attempt was deleted while the server was probed. Nothing is sent. */
  | { kind: 'gone' }
  /** Another run settled the attempt while the server was probed. Nothing is sent. */
  | { kind: 'settled' };

export type ChargePorts = {
  /** Reads the attempt from the database. Nothing is sent for one that is gone or settled. */
  checkAttempt: (pending: PendingCharge) => Promise<AttemptCheck>;
  /** Asked once, only before the first send. False: no answer from the server right now. */
  canReachServer: () => Promise<boolean>;
  /**
   * Only for an attempt never sent: the topic is counted again, so the exam is
   * charged for the questions it will really get (a retake keeps its own set).
   */
  prepareCharge: (pending: PendingCharge) => Promise<PreparedCharge>;
  /**
   * Records, before the first request goes out, that the server may now know this key. A crash mid-request then counts as sent.
   * False: nothing was recorded (the attempt is gone, settled or was already marked), so nothing may be sent.
   */
  markAttempted: (attemptId: string) => Promise<boolean>;
  requestCharge: (charge: { idempotencyKey: string; examName: string; itemCount: number }) => Promise<{ balanceUnits: number; sendableUnits?: number }>;
  /** Called with the server's balance (and the sendable part of it, when it says) as soon as it says it charged, before anything else can fail. */
  applyBalance: (balanceUnits: number, sendableUnits?: number) => void;
  /** Picks the questions, copies them in and marks the attempt ready or scheduled. `source_missing`: nothing left to pick from. */
  buildAttempt: (attemptId: string) => Promise<'built' | 'already_built' | 'source_missing'>;
  /** Keeps the attempt but ends its charging: it is never sent again and holds no questions. False: it is gone or no longer charging. */
  markUnconfirmed: (attemptId: string) => Promise<boolean>;
  /** Deletes the attempt (and its exam, if it was the exam's only one). */
  discardAttempt: (attemptId: string) => Promise<void>;
};

export type ChargeOutcome =
  | { kind: 'ready'; attemptId: string; balanceUnits: number }
  /** The server charged, but the topic has nothing left to build the exam from. */
  | { kind: 'source_missing'; balanceUnits: number }
  /** Nothing was charged and no request was sent: the topic has no questions left. The attempt was dropped. */
  | { kind: 'topic_empty' }
  /** Nothing was charged and no request was sent: the topic was deleted. The attempt was dropped. */
  | { kind: 'topic_gone' }
  /** The attempt was already built by another run. Nothing was sent; the screen re-reads. */
  | { kind: 'settled'; attemptId: string }
  /**
   * The attempt no longer exists. Nothing more was sent. `mayHaveCharged`: a request may already have gone out under
   * its key (or it is not known whether one did), so "nothing was charged" cannot be said.
   */
  | { kind: 'gone'; mayHaveCharged: boolean }
  /** `itemCount`: what was asked for, which may differ from what was saved if the topic changed while it waited. */
  | { kind: 'insufficient_points'; itemCount: number }
  /** The server holds this key with a different body. It may or may not have charged: the attempt is kept (marked unconfirmed), never deleted or retried. */
  | { kind: 'unconfirmed'; itemCount: number }
  /** The server refused the request for good; the attempt was dropped. */
  | { kind: 'rejected'; code: ApiErrorCode }
  /** No answer: the attempt is kept and will be tried again with the same key. */
  | { kind: 'offline'; itemCount: number }
  /** The server answered with trouble of its own: kept and tried again the same way. */
  | { kind: 'unavailable'; itemCount: number }
  | { kind: 'cancelled' };

/** Codes that mean the server looked at this request and will never accept it. */
const REFUSED_FOR_GOOD: readonly ApiErrorCode[] = ['validation_failed', 'forbidden', 'not_found', 'method_not_allowed'];

export async function settleCharge(saved: PendingCharge, ports: ChargePorts): Promise<ChargeOutcome> {
  const check = await ports.checkAttempt(saved);
  // Deleted before anything was read: whether a request ever went out is not known.
  if (check.kind === 'gone') return { kind: 'gone', mayHaveCharged: true };
  if (check.kind === 'settled') return { kind: 'settled', attemptId: saved.attemptId };

  let pending: PendingCharge = { ...saved, itemCount: check.itemCount };
  if (!check.isSent) {
    // Server not reachable: send nothing and mark nothing, so the exam stays counted as never sent and is counted again at the first settle that reaches it.
    if (!(await ports.canReachServer())) return { kind: 'offline', itemCount: pending.itemCount };
    const prepared = await ports.prepareCharge(pending);
    // The probe can take seconds: the attempt may have been deleted or settled meanwhile.
    // The check just before said never sent, and nothing has gone out since.
    if (prepared.kind === 'gone') return { kind: 'gone', mayHaveCharged: false };
    if (prepared.kind === 'settled') return { kind: 'settled', attemptId: saved.attemptId };
    if (prepared.kind !== 'send') {
      await ports.discardAttempt(saved.attemptId);
      return { kind: prepared.kind };
    }
    pending = { ...pending, itemCount: prepared.itemCount };
    if (!(await ports.markAttempted(pending.attemptId))) return settleUnmarked(pending, ports);
  }

  let balanceUnits: number;
  let sendableUnits: number | undefined;
  try {
    ({ balanceUnits, sendableUnits } = await ports.requestCharge({ idempotencyKey: pending.chargeId, examName: pending.examName, itemCount: pending.itemCount }));
  } catch (error) {
    return interpretChargeFailure(error, pending, ports);
  }

  if (sendableUnits === undefined) ports.applyBalance(balanceUnits);
  else ports.applyBalance(balanceUnits, sendableUnits);
  const built = await ports.buildAttempt(pending.attemptId);
  if (built === 'source_missing') {
    await ports.discardAttempt(pending.attemptId);
    return { kind: 'source_missing', balanceUnits };
  }
  return { kind: 'ready', attemptId: pending.attemptId, balanceUnits };
}

/** The mark did not take, so no request may go out. Says why: gone, settled, or already marked by an earlier send (kept, tried again with its saved count). */
async function settleUnmarked(pending: PendingCharge, ports: ChargePorts): Promise<ChargeOutcome> {
  const check = await ports.checkAttempt(pending);
  if (check.kind === 'gone') return { kind: 'gone', mayHaveCharged: false };
  if (check.kind === 'settled') return { kind: 'settled', attemptId: pending.attemptId };
  return { kind: 'unavailable', itemCount: check.itemCount };
}

async function interpretChargeFailure(error: unknown, pending: PendingCharge, ports: ChargePorts): Promise<ChargeOutcome> {
  if (error instanceof RequestCancelledError) return { kind: 'cancelled' };
  if (error instanceof OfflineError) return { kind: 'offline', itemCount: pending.itemCount };
  if (error instanceof ApiError) {
    if (error.code === 'insufficient_points') {
      await ports.discardAttempt(pending.attemptId);
      return { kind: 'insufficient_points', itemCount: pending.itemCount };
    }
    if (error.code === 'idempotency_key_reused') {
      // The request went out, so a vanished attempt may well have been charged.
      if (!(await ports.markUnconfirmed(pending.attemptId))) return { kind: 'gone', mayHaveCharged: true };
      return { kind: 'unconfirmed', itemCount: pending.itemCount };
    }
    if (REFUSED_FOR_GOOD.includes(error.code)) {
      await ports.discardAttempt(pending.attemptId);
      return { kind: 'rejected', code: error.code };
    }
    return { kind: 'unavailable', itemCount: pending.itemCount };
  }
  throw error;
}

/** True when the attempt is still waiting and a later run should try it again. */
export function isChargeStillPending(outcome: ChargeOutcome): boolean {
  return outcome.kind === 'offline' || outcome.kind === 'unavailable' || outcome.kind === 'cancelled';
}
