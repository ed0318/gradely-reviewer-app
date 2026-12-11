import { describe, expect, it } from 'vitest';
import { ApiError, OfflineError, RequestCancelledError } from '@/api/errors';
import { isChargeStillPending, settleCharge, type AttemptCheck, type ChargePorts, type PendingCharge } from '../chargeFlow';

const PENDING: PendingCharge = { attemptId: 'attempt-1', chargeId: 'key-1', examName: 'Numerical drill', itemCount: 30 };

/** A server that charges once per key, like reviewer-api, and a phone whose connection can drop. */
function createWorld(balanceUnits: number) {
  const world = {
    balanceUnits,
    chargesByKey: new Map<string, number>(),
    /** What the reachability probe before sending answers. */
    looksOnline: true,
    /** The connection while the request is out: false makes it fail with no answer. */
    isOnline: true,
    /** The request reaches the server and charges, but the answer is lost on the way back. */
    losesAnswer: false,
    keysSent: [] as string[],
    built: [] as string[],
    discarded: [] as string[],
    unconfirmed: [] as string[],
    /** What marking it unconfirmed finds: false when the attempt vanished meanwhile. */
    canMarkUnconfirmed: true,
    appliedBalances: [] as number[],
    buildResult: 'built' as 'built' | 'already_built' | 'source_missing',
    /** What the topic holds now; null keeps the saved count. 0 is an emptied topic, 'deleted' a topic that is gone. */
    recount: null as number | 'deleted' | null,
    /** The row as the database holds it; `isSent` flips when the attempt is marked. */
    attempt: { kind: 'charging', itemCount: 30, isSent: false } as AttemptCheck,
    /** Runs while the reachability probe is out: what happens to the attempt during those seconds. */
    duringProbe: null as (() => void) | null,
    log: [] as string[],
  };
  const ports: ChargePorts = {
    checkAttempt: async () => {
      world.log.push('check');
      return world.attempt;
    },
    canReachServer: async () => {
      world.log.push('probe');
      world.duringProbe?.();
      return world.looksOnline;
    },
    prepareCharge: async (pending) => {
      world.log.push('prepare');
      if (world.attempt.kind !== 'charging') return { kind: world.attempt.kind };
      if (world.recount === null) return { kind: 'send', itemCount: pending.itemCount };
      if (world.recount === 'deleted') return { kind: 'topic_gone' };
      return world.recount === 0 ? { kind: 'topic_empty' } : { kind: 'send', itemCount: world.recount };
    },
    markAttempted: async () => {
      world.log.push('mark');
      if (world.attempt.kind !== 'charging' || world.attempt.isSent) return false;
      world.attempt = { ...world.attempt, isSent: true };
      return true;
    },
    requestCharge: async ({ idempotencyKey, itemCount }) => {
      world.log.push('request');
      world.keysSent.push(idempotencyKey);
      if (!world.isOnline) throw new OfflineError();
      if (!world.chargesByKey.has(idempotencyKey)) {
        if (world.balanceUnits < itemCount) throw new ApiError(402, 'insufficient_points', 'Not enough.');
        world.balanceUnits -= itemCount;
        world.chargesByKey.set(idempotencyKey, itemCount);
      }
      if (world.losesAnswer) throw new OfflineError();
      return { balanceUnits: world.balanceUnits };
    },
    applyBalance: (units) => world.appliedBalances.push(units),
    buildAttempt: async (attemptId) => {
      world.built.push(attemptId);
      return world.buildResult;
    },
    markUnconfirmed: async (attemptId) => {
      world.unconfirmed.push(attemptId);
      return world.canMarkUnconfirmed;
    },
    discardAttempt: async (attemptId) => {
      world.discarded.push(attemptId);
    },
  };
  return { world, ports };
}

describe('the charge flow while the server cannot be reached', () => {
  it('counts nothing, marks nothing and sends nothing, and keeps the attempt waiting', async () => {
    const { world, ports } = createWorld(100);
    world.looksOnline = false;
    expect(await settleCharge(PENDING, ports)).toEqual({ kind: 'offline', itemCount: 30 });
    expect(world.log).toEqual(['check', 'probe']);
    expect(world.keysSent).toEqual([]);
    expect(world.discarded).toEqual([]);
  });

  it('counts again at the first settle that reaches the server: probe, prepare, mark, then the request', async () => {
    const { world, ports } = createWorld(100);
    world.looksOnline = false;
    await settleCharge(PENDING, ports);
    world.looksOnline = true;
    world.recount = 12;
    world.log.length = 0;
    expect(await settleCharge(PENDING, ports)).toEqual({ kind: 'ready', attemptId: 'attempt-1', balanceUnits: 88 });
    expect(world.log).toEqual(['check', 'probe', 'prepare', 'mark', 'request']);
    expect(world.chargesByKey.get('key-1')).toBe(12);
  });

  it('keeps a request that failed after the probe as sent: no probe, no count, the same body on the retry', async () => {
    const { world, ports } = createWorld(100);
    world.recount = 12;
    world.losesAnswer = true;
    expect(await settleCharge(PENDING, ports)).toEqual({ kind: 'offline', itemCount: 12 });
    expect(world.log).toEqual(['check', 'probe', 'prepare', 'mark', 'request']);
    world.attempt = { kind: 'charging', itemCount: 12, isSent: true };
    world.losesAnswer = false;
    world.recount = 40; // would change the body if it were looked at
    world.looksOnline = false; // and the probe is not asked for a sent attempt
    world.log.length = 0;
    expect(await settleCharge({ ...PENDING, itemCount: 12 }, ports)).toMatchObject({ kind: 'ready' });
    expect(world.log).toEqual(['check', 'request']);
    expect(world.chargesByKey.get('key-1')).toBe(12);
    expect(world.balanceUnits).toBe(88);
  });
});

describe('the charge flow and the sendable amount', () => {
  it('AC18: hands the server\'s sendable amount to the balance, so the Points tab needs no /me', async () => {
    const { ports } = createWorld(100);
    const applied: Array<[number, number | undefined]> = [];
    ports.applyBalance = (...args) => applied.push([args[0], args[1]]);
    ports.requestCharge = async () => ({ balanceUnits: 70, sendableUnits: 60 });
    expect(await settleCharge(PENDING, ports)).toMatchObject({ kind: 'ready', balanceUnits: 70 });
    expect(applied).toEqual([[70, 60]]);
  });

  it('an older server that sends no sendable amount still applies the balance, with one argument', async () => {
    const { ports } = createWorld(100);
    const calls: unknown[][] = [];
    ports.applyBalance = (...args: unknown[]) => calls.push(args);
    await settleCharge(PENDING, ports);
    expect(calls).toEqual([[70]]);
  });
});

describe('the charge flow when the attempt changed under it', () => {
  it('sends nothing for an attempt another run already built', async () => {
    const { world, ports } = createWorld(100);
    world.attempt = { kind: 'settled' };
    expect(await settleCharge(PENDING, ports)).toEqual({ kind: 'settled', attemptId: 'attempt-1' });
    expect(world.log).toEqual(['check']);
    expect(world.keysSent).toEqual([]);
    expect(world.discarded).toEqual([]);
  });

  it('sends nothing for an attempt deleted while the server was probed', async () => {
    const { world, ports } = createWorld(100);
    world.duringProbe = () => {
      world.attempt = { kind: 'gone' };
    };
    // Checked as never sent, and nothing went out since: it can say nothing was charged.
    expect(await settleCharge(PENDING, ports)).toEqual({ kind: 'gone', mayHaveCharged: false });
    expect(world.log).toEqual(['check', 'probe', 'prepare']);
    expect(world.keysSent).toEqual([]);
    expect(world.discarded).toEqual([]);
  });

  it('sends nothing for an attempt built by another run while the server was probed', async () => {
    const { world, ports } = createWorld(100);
    world.duringProbe = () => {
      world.attempt = { kind: 'settled' };
    };
    expect(await settleCharge(PENDING, ports)).toEqual({ kind: 'settled', attemptId: 'attempt-1' });
    expect(world.keysSent).toEqual([]);
    expect(world.discarded).toEqual([]);
  });

  it('sends nothing when the mark does not take because the attempt vanished after it was prepared', async () => {
    const { world, ports } = createWorld(100);
    const prepare = ports.prepareCharge;
    ports.prepareCharge = async (pending) => {
      const prepared = await prepare(pending);
      world.attempt = { kind: 'gone' };
      return prepared;
    };
    expect(await settleCharge(PENDING, ports)).toEqual({ kind: 'gone', mayHaveCharged: false });
    expect(world.log).toEqual(['check', 'probe', 'prepare', 'mark', 'check']);
    expect(world.keysSent).toEqual([]);
  });

  it('sends nothing when the mark does not take because another run settled it, or it was already marked', async () => {
    const settled = createWorld(100);
    const prepareSettled = settled.ports.prepareCharge;
    settled.ports.prepareCharge = async (pending) => {
      const prepared = await prepareSettled(pending);
      settled.world.attempt = { kind: 'settled' };
      return prepared;
    };
    expect(await settleCharge(PENDING, settled.ports)).toEqual({ kind: 'settled', attemptId: 'attempt-1' });
    expect(settled.world.keysSent).toEqual([]);

    const marked = createWorld(100);
    const prepareMarked = marked.ports.prepareCharge;
    marked.ports.prepareCharge = async (pending) => {
      const prepared = await prepareMarked(pending);
      marked.world.attempt = { kind: 'charging', itemCount: 30, isSent: true };
      return prepared;
    };
    expect(await settleCharge(PENDING, marked.ports)).toEqual({ kind: 'unavailable', itemCount: 30 });
    expect(marked.world.keysSent).toEqual([]);
    expect(marked.world.discarded).toEqual([]);
  });

  it('sends nothing for an attempt that is gone', async () => {
    const { world, ports } = createWorld(100);
    world.attempt = { kind: 'gone' };
    // Nothing was read of it: whether a request ever went out is not known.
    expect(await settleCharge(PENDING, ports)).toEqual({ kind: 'gone', mayHaveCharged: true });
    expect(world.keysSent).toEqual([]);
  });
});

describe('the charge flow when the topic is not there any more', () => {
  it('drops an emptied topic with no request and nothing charged', async () => {
    const { world, ports } = createWorld(100);
    world.recount = 0;
    expect(await settleCharge(PENDING, ports)).toEqual({ kind: 'topic_empty' });
    expect(world.log).toEqual(['check', 'probe', 'prepare']);
    expect(world.discarded).toEqual(['attempt-1']);
  });

  it('drops a deleted topic with its own outcome, no request and nothing charged', async () => {
    const { world, ports } = createWorld(100);
    world.recount = 'deleted';
    expect(await settleCharge(PENDING, ports)).toEqual({ kind: 'topic_gone' });
    expect(world.keysSent).toEqual([]);
    expect(world.discarded).toEqual(['attempt-1']);
  });
});

describe('the charge flow when the server holds the key with another body (409)', () => {
  it('marks the attempt unconfirmed and says so, never "nothing was charged"', async () => {
    const { world, ports } = createWorld(100);
    world.attempt = { kind: 'charging', itemCount: 30, isSent: true };
    ports.requestCharge = async () => {
      throw new ApiError(409, 'idempotency_key_reused', 'Key reused.');
    };
    const outcome = await settleCharge(PENDING, ports);
    expect(outcome).toEqual({ kind: 'unconfirmed', itemCount: 30 });
    expect(world.unconfirmed).toEqual(['attempt-1']);
    expect(world.discarded).toEqual([]);
    expect(world.built).toEqual([]);
    expect(isChargeStillPending(outcome)).toBe(false);
  });
});

describe('the charge flow when the attempt cannot be marked unconfirmed', () => {
  it('says gone, and that it may have been charged, because the request had gone out', async () => {
    const { world, ports } = createWorld(100);
    world.attempt = { kind: 'charging', itemCount: 30, isSent: true };
    world.canMarkUnconfirmed = false;
    ports.requestCharge = async () => {
      throw new ApiError(409, 'idempotency_key_reused', 'Key reused.');
    };
    const outcome = await settleCharge(PENDING, ports);
    expect(outcome).toEqual({ kind: 'gone', mayHaveCharged: true });
    expect(isChargeStillPending(outcome)).toBe(false);
    expect(world.discarded).toEqual([]);
    expect(world.built).toEqual([]);
  });
});

describe('the charge flow', () => {
  it('charges, takes the balance, builds the attempt and is ready', async () => {
    const { world, ports } = createWorld(100);
    expect(await settleCharge(PENDING, ports)).toEqual({ kind: 'ready', attemptId: 'attempt-1', balanceUnits: 70 });
    expect(world.appliedBalances).toEqual([70]);
    expect(world.built).toEqual(['attempt-1']);
    expect(world.discarded).toEqual([]);
  });

  it('drops the local attempt on a 402 and builds nothing', async () => {
    const { world, ports } = createWorld(10);
    expect(await settleCharge(PENDING, ports)).toEqual({ kind: 'insufficient_points', itemCount: 30 });
    expect(world.discarded).toEqual(['attempt-1']);
    expect(world.built).toEqual([]);
    expect(world.appliedBalances).toEqual([]);
  });

  it('keeps the attempt when offline, builds nothing, and says to try again', async () => {
    const { world, ports } = createWorld(100);
    world.isOnline = false;
    const outcome = await settleCharge(PENDING, ports);
    expect(outcome).toEqual({ kind: 'offline', itemCount: 30 });
    expect(isChargeStillPending(outcome)).toBe(true);
    expect(world.discarded).toEqual([]);
    expect(world.built).toEqual([]);
  });

  it('retries with the same key and charges exactly once after going offline', async () => {
    const { world, ports } = createWorld(100);
    world.isOnline = false;
    await settleCharge(PENDING, ports);
    world.isOnline = true;
    expect(await settleCharge(PENDING, ports)).toMatchObject({ kind: 'ready', balanceUnits: 70 });
    expect(world.keysSent).toEqual(['key-1', 'key-1']);
    expect(world.chargesByKey.size).toBe(1);
    expect(world.balanceUnits).toBe(70);
  });

  it('charges once even when the server charged but the answer never arrived', async () => {
    const { world, ports } = createWorld(100);
    world.losesAnswer = true;
    expect(await settleCharge(PENDING, ports)).toEqual({ kind: 'offline', itemCount: 30 });
    expect(world.balanceUnits).toBe(70);

    world.losesAnswer = false;
    expect(await settleCharge(PENDING, ports)).toMatchObject({ kind: 'ready', balanceUnits: 70 });
    expect(world.keysSent).toEqual(['key-1', 'key-1']);
    expect(world.balanceUnits).toBe(70);
  });

  it('keeps the attempt on a server error, to try again with the same key', async () => {
    const { world, ports } = createWorld(100);
    ports.requestCharge = async () => {
      throw new ApiError(503, 'service_unavailable', 'Busy.');
    };
    const outcome = await settleCharge(PENDING, ports);
    expect(outcome).toEqual({ kind: 'unavailable', itemCount: 30 });
    expect(isChargeStillPending(outcome)).toBe(true);
    expect(world.discarded).toEqual([]);
  });

  it('drops the attempt when the server refuses the request for good', async () => {
    const { world, ports } = createWorld(100);
    ports.requestCharge = async () => {
      throw new ApiError(422, 'validation_failed', 'Bad.');
    };
    expect(await settleCharge(PENDING, ports)).toEqual({ kind: 'rejected', code: 'validation_failed' });
    expect(world.discarded).toEqual(['attempt-1']);
  });

  it('does nothing more when the screen cancelled the request, and keeps the attempt', async () => {
    const { world, ports } = createWorld(100);
    ports.requestCharge = async () => {
      throw new RequestCancelledError();
    };
    const outcome = await settleCharge(PENDING, ports);
    expect(outcome).toEqual({ kind: 'cancelled' });
    expect(isChargeStillPending(outcome)).toBe(true);
    expect(world.discarded).toEqual([]);
  });

  it('reports a charged exam whose topic has nothing left, after taking the balance', async () => {
    const { world, ports } = createWorld(100);
    world.buildResult = 'source_missing';
    expect(await settleCharge(PENDING, ports)).toEqual({ kind: 'source_missing', balanceUnits: 70 });
    expect(world.appliedBalances).toEqual([70]);
    expect(world.discarded).toEqual(['attempt-1']);
  });

  it('lets an error that is not the network or the server through', async () => {
    const { ports } = createWorld(100);
    ports.requestCharge = async () => {
      throw new Error('boom');
    };
    await expect(settleCharge(PENDING, ports)).rejects.toThrow('boom');
  });
});
