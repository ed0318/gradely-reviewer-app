import { describe, expect, it } from 'vitest';
import { ApiError } from '@/api/errors';
import { settleCharge, type ChargePorts, type PendingCharge } from '../chargeFlow';
import { classifySendFailure } from '@/features/points/send/sendFailure';

/**
 * The 402 mapping below zero (QA, T7). reviewer-api keeps the codes and only
 * changes the message when the balance is below zero (spec, Errors). The app
 * must switch on the code: these use the server's exact below-zero texts.
 */

const SERVER_EXAM_BELOW_ZERO = 'Your balance is below zero after a refund, so you cannot create exams yet. Points you buy cover it first.';
const SERVER_SEND_BELOW_ZERO = 'You cannot send points while your balance is below zero. Points you buy cover it first.';

const PENDING: PendingCharge = { attemptId: 'attempt-1', chargeId: 'key-1', examName: 'Algebra', itemCount: 30 };

/** An exam saved while the balance looked fine (offline), settled after a refund took the balance below zero. */
function createPortsRefusedBelowZero() {
  const log: string[] = [];
  const ports: ChargePorts = {
    checkAttempt: async () => ({ kind: 'charging', itemCount: 30, isSent: false }),
    canReachServer: async () => true,
    prepareCharge: async (pending) => ({ kind: 'send', itemCount: pending.itemCount }),
    markAttempted: async () => true,
    requestCharge: async () => {
      throw new ApiError(402, 'insufficient_points', SERVER_EXAM_BELOW_ZERO);
    },
    applyBalance: (units) => log.push(`balance ${units}`),
    buildAttempt: async (attemptId) => {
      log.push(`build ${attemptId}`);
      return 'built';
    },
    markUnconfirmed: async (attemptId) => {
      log.push(`unconfirmed ${attemptId}`);
      return true;
    },
    discardAttempt: async (attemptId) => {
      log.push(`discard ${attemptId}`);
    },
  };
  return { ports, log };
}

describe('a 402 with the below-zero message', () => {
  it('on an exam charge is "insufficient_points": the waiting attempt is dropped, nothing is built and no balance is applied', async () => {
    const { ports, log } = createPortsRefusedBelowZero();
    expect(await settleCharge(PENDING, ports)).toEqual({ kind: 'insufficient_points', itemCount: 30 });
    expect(log).toEqual(['discard attempt-1']);
  });

  it('on a preview or a send is "over_sendable", the same as above zero', () => {
    expect(classifySendFailure(new ApiError(402, 'insufficient_sendable_points', SERVER_SEND_BELOW_ZERO))).toEqual({ kind: 'over_sendable' });
  });
});
