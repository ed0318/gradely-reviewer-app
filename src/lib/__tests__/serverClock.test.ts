import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Each test gets the module fresh: it keeps the anchor in memory.
const load = async () => {
  vi.resetModules();
  return import('../serverClock');
};

const header = (ms: number) => new Date(ms).toUTCString();
const SERVER = Date.UTC(2026, 11, 5, 4, 0, 0); // 12:00 in Manila
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/** The monotonic clock the app reads, and the phone's own, each set by hand. */
let mono = 0;
const phoneClock = (ms: number) => vi.setSystemTime(ms);
/** Time really passing: the monotonic clock and the phone's clock both move. */
const pass = (ms: number) => {
  mono += ms;
  vi.setSystemTime(Date.now() + ms);
};
/** Time passing while the phone sleeps: the phone's clock moves, the monotonic one stops. */
const sleep = (ms: number) => vi.setSystemTime(Date.now() + ms);

beforeEach(() => {
  mono = 5_000;
  vi.spyOn(performance, 'now').mockImplementation(() => mono);
  vi.useFakeTimers({ toFake: ['Date'] });
  phoneClock(SERVER);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('the server clock, anchored on an answer', () => {
  it('takes the phone’s clock as right until the API says otherwise', async () => {
    const clock = await load();
    expect(clock.serverNow()).toBe(SERVER);
    expect(clock.clockSkew()).toBe(0);
  });

  it('reads the server’s time off an answer’s Date header, and counts on from it', async () => {
    const clock = await load();
    phoneClock(SERVER + HOUR); // the phone runs an hour ahead
    clock.noteServerDate(header(SERVER), mono, mono + 200);
    mono += 200;
    expect(Math.abs(clock.serverNow() - (SERVER + 500 + 100))).toBeLessThanOrEqual(1);
    pass(10 * MIN);
    expect(Math.abs(clock.serverNow() - (SERVER + 10 * MIN + 600))).toBeLessThanOrEqual(1);
  });

  it('is not taken back when the phone’s date is set back', async () => {
    const clock = await load();
    clock.noteServerDate(header(SERVER), mono, mono);
    pass(2 * HOUR);
    const before = clock.serverNow();

    phoneClock(SERVER - 30 * DAY);
    expect(clock.serverNow()).toBe(before);
    pass(HOUR);
    phoneClock(SERVER - 40 * DAY); // set back again, further
    expect(clock.serverNow()).toBe(before + HOUR);
  });

  it('keeps time moving when the monotonic clock stops while the phone sleeps', async () => {
    const clock = await load();
    clock.noteServerDate(header(SERVER), mono, mono);
    pass(10 * MIN);
    sleep(8 * HOUR); // a night in the background: `performance.now()` did not move
    expect(clock.serverNow()).toBe(SERVER + 500 + 10 * MIN + 8 * HOUR);
    pass(MIN);
    expect(clock.serverNow()).toBe(SERVER + 500 + 10 * MIN + 8 * HOUR + MIN);
  });

  it('is pulled forward by a phone set ahead, and the next answer puts it right', async () => {
    const clock = await load();
    clock.noteServerDate(header(SERVER), mono, mono);
    phoneClock(SERVER + 12 * HOUR);
    expect(clock.serverNow()).toBe(SERVER + 500 + 12 * HOUR);
    clock.noteServerDate(header(SERVER + 1_000), mono, mono);
    expect(clock.serverNow()).toBe(SERVER + 1_000 + 500);
    expect(clock.clockSkew()).toBe(12 * HOUR - 1_500);
  });

  it('takes a later answer over the count, because the server is the truth', async () => {
    const clock = await load();
    clock.noteServerDate(header(SERVER), mono, mono);
    pass(DAY);
    clock.noteServerDate(header(SERVER + DAY + 3 * HOUR), mono, mono); // the server says 3 hours more
    expect(clock.serverNow()).toBe(SERVER + DAY + 3 * HOUR + 500);
  });

  it('ignores an answer without a usable date, or an old cached one', async () => {
    const clock = await load();
    expect(clock.noteServerDate(null, 0, 0)).toBeNull();
    expect(clock.noteServerDate('not a date', 0, 0)).toBeNull();
    clock.noteServerDate(header(SERVER), mono, mono);
    pass(30 * MIN);
    clock.noteServerDate(header(SERVER), mono, mono); // the first answer, served again from a cache
    expect(clock.serverNow()).toBe(SERVER + 500 + 30 * MIN);
  });

  it('is not held back by a cached answer while the phone is set ahead', async () => {
    const clock = await load();
    clock.noteServerDate(header(SERVER), mono, mono);
    phoneClock(SERVER + 3 * DAY);
    clock.noteServerDate(header(SERVER + MIN), mono, mono); // a real answer, a minute on
    expect(clock.serverNow()).toBe(SERVER + MIN + 500);
  });
});

/** What the phone kept at the last answer: the server's time, the skew, and the phone's own clock then. */
const kept = (over: Partial<{ floor: number; skew: number; phoneAt: number | null }> = {}) => ({
  floor: SERVER,
  skew: 0,
  phoneAt: SERVER,
  ...over,
});

describe('the server clock with no answer this launch', () => {
  it('starts the guess over from the record even when something asked before it arrived', async () => {
    const clock = await load();
    phoneClock(SERVER - 20 * DAY);
    clock.serverNow();
    clock.restoreClockRecord(kept());
    expect(clock.serverNow()).toBe(SERVER);
  });

  it.each([
    ['slow', -3 * DAY],
    ['fast', 3 * DAY],
  ])('keeps the server’s time on a phone that was always 3 days %s', async (_, skew) => {
    const clock = await load();
    phoneClock(SERVER + skew + 10 * MIN); // ten minutes after the last answer, by the phone
    clock.restoreClockRecord(kept({ floor: SERVER, skew, phoneAt: SERVER + skew }));
    expect(clock.serverNow()).toBe(SERVER + 10 * MIN);
  });

  it('puts the kept floor first, even when the phone and its skew would say earlier', async () => {
    const clock = await load();
    phoneClock(SERVER + HOUR);
    clock.restoreClockRecord(kept({ floor: SERVER + 2 * DAY, skew: HOUR, phoneAt: SERVER + HOUR }));
    expect(clock.serverNow()).toBe(SERVER + 2 * DAY);
  });

  it('does not trust a skew a week or more out', async () => {
    const clock = await load();
    clock.restoreClockRecord(kept({ floor: SERVER - MIN, skew: 9 * DAY, phoneAt: null }));
    expect(clock.serverNow()).toBe(SERVER);
  });

});

describe('what is kept on the phone', () => {
  it('is nothing until there is something trustworthy', async () => {
    const clock = await load();
    clock.serverNow();
    expect(clock.clockToKeep()).toBeNull();
  });

  it('is the floor counting on by the monotonic clock alone, never the phone’s clock', async () => {
    const clock = await load();
    clock.noteServerDate(header(SERVER), mono, mono);
    const first = clock.clockToKeep()?.floor ?? 0;
    pass(3 * MIN);
    expect(clock.clockToKeep()?.floor).toBe(first + 3 * MIN);
    phoneClock(Date.now() + 5 * DAY); // set forward
    expect(clock.clockToKeep()?.floor).toBe(first + 3 * MIN);
    phoneClock(SERVER - 5 * DAY); // set back
    expect(clock.clockToKeep()?.floor).toBe(first + 3 * MIN);
  });

  it('is the skew and the phone’s clock as the last answer measured them', async () => {
    const clock = await load();
    phoneClock(SERVER + 2 * HOUR);
    clock.noteServerDate(header(SERVER), mono, mono);
    const keep = clock.clockToKeep();
    expect(Math.abs((keep?.skew ?? 0) - 2 * HOUR)).toBeLessThanOrEqual(500);
    expect(keep?.phoneAt).toBe(SERVER + 2 * HOUR);
    phoneClock(SERVER + 9 * DAY); // changed since: not the phone's normal
    expect(clock.clockToKeep()).toEqual(keep);
  });

  it('keeps only the old skew and phone clock while no answer has come, and the floor still advances', async () => {
    const clock = await load();
    phoneClock(SERVER + 2 * HOUR);
    clock.restoreClockRecord(kept({ skew: 2 * HOUR, phoneAt: SERVER + 2 * HOUR }));
    pass(4 * MIN);
    phoneClock(SERVER + 14 * HOUR); // forward 12 hours offline by mistake
    expect(clock.clockToKeep()).toEqual({ floor: SERVER + 4 * MIN, skew: 2 * HOUR, phoneAt: SERVER + 2 * HOUR });
  });

});

describe('the phone’s clock against the server’s, for reminders', () => {
  it('measures how far ahead the phone runs, and hands the phone its own reading of a real instant', async () => {
    const clock = await load();
    const told = vi.fn();
    clock.onSkewChanged(told);
    phoneClock(SERVER + HOUR);
    clock.noteServerDate(header(SERVER), mono, mono);

    expect(Math.abs(clock.clockSkew() - HOUR)).toBeLessThanOrEqual(500);
    expect(told).toHaveBeenCalledTimes(1);
    const realFire = SERVER + 20 * MIN;
    expect(Math.abs(clock.phoneTimeFor(realFire) - (realFire + HOUR))).toBeLessThanOrEqual(500);
  });

  it('ignores network jitter', async () => {
    const clock = await load();
    clock.noteServerDate(header(SERVER), mono, mono + 300);
    const told = vi.fn();
    clock.onSkewChanged(told);
    pass(5_000);
    clock.noteServerDate(header(SERVER + 5_000), mono, mono + 1_500);
    expect(told).not.toHaveBeenCalled();
  });

  it('hears of a clock set back offline the next time it is checked, with no answer from the API', async () => {
    const clock = await load();
    clock.noteServerDate(header(SERVER), mono, mono);
    const told = vi.fn();
    clock.onSkewChanged(told);
    expect(clock.checkPhoneClock()).toBeNull();

    phoneClock(SERVER - 2 * HOUR);
    expect(Math.round((clock.checkPhoneClock() ?? 0) / MIN)).toBe(-120);
    expect(told).toHaveBeenCalledTimes(1);
    expect(clock.checkPhoneClock()).toBeNull();
  });

  it('always reads a whole number of ms, even when the monotonic clock is fractional', async () => {
    const clock = await load();
    clock.noteServerDate(header(SERVER), mono, mono);
    mono += 1234.567;
    expect(Number.isInteger(clock.serverNow())).toBe(true);
  });
});
