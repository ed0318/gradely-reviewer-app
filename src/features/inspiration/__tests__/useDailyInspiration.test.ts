import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { manilaEpoch } from '@/lib/manilaDay';
import { DEFAULT_PREFERENCES } from '@/features/preferences/preferenceParsing';
import type { InspirationPrefs, Preferences } from '@/features/preferences/preferenceTypes';

/**
 * QA (T-A8): the daily card's host hook, end to end through its rules. The preferences file is an in-memory
 * stand-in, the server clock is held by the test, and the phone's own clock is moved separately (fake `Date`)
 * to prove only the server clock and the Manila day count. Quotes only (Ed, 18 Dec: no verses).
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));

const held = vi.hoisted(() => ({
  serverNow: 0,
  isTourRunning: false,
  prefs: null as unknown as Preferences,
  writes: 0,
  readFailure: null as Error | null,
  readGate: null as Promise<void> | null,
}));

vi.mock('@/lib/serverClock', () => ({ serverNow: () => held.serverNow }));
vi.mock('@/features/tour/store', () => ({ getTour: () => ({ running: held.isTourRunning }) }));
vi.mock('@/devLog/actionLog', () => ({ logAction: vi.fn() }));
vi.mock('@/features/preferences/preferenceQueries', () => ({ applySavedPreferences: vi.fn() }));
vi.mock('@/features/preferences/preferenceFiles', () => ({
  readPreferences: async () => {
    if (held.readGate) await held.readGate;
    if (held.readFailure) throw held.readFailure;
    return held.prefs;
  },
  updatePreferences: async (update: (current: Preferences) => Preferences) => {
    held.prefs = update(held.prefs);
    held.writes += 1;
    return held.prefs;
  },
}));
vi.mock('../inspirationContent', () => ({
  INSPIRATION_ENTRIES: [
    { id: 'quote:1', text: 'Sige lang, one page at a time.', author: null },
    { id: 'quote:2', text: 'Pahinga muna, then try again.', author: null },
    { id: 'quote:3', text: 'Small steps still count.', author: null },
  ],
}));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { emitAppState, countAppStateListeners } = await import('@/testing/reactNativeStub');
const { router } = await import('@/testing/expoRouterStub');
const { logAction } = await import('@/devLog/actionLog');
const { markSetupJustFinished, consumeSetupJustFinished } = await import('../setupFinishedSignal');
const { useDailyInspiration } = await import('../hooks/useDailyInspiration');

const MINUTE = 60_000;
const MORNING_18 = manilaEpoch(2026, 12, 18, 7, 0);

function setInspiration(change: Partial<InspirationPrefs>): void {
  held.prefs = { ...held.prefs, inspiration: { ...held.prefs.inspiration, ...change } };
}

function setServerAndPhone(ms: number): void {
  held.serverNow = ms;
  vi.setSystemTime(ms);
}

async function openApp() {
  const hook = renderHook(() => useDailyInspiration());
  await settle();
  return hook;
}

/** The app goes to the background and comes back `awayMs` later by the server; the phone's clock may jump more. */
async function returnAfter(awayMs: number, phoneClockJumpMs = 0) {
  emitAppState('background');
  held.serverNow += awayMs;
  vi.setSystemTime(Date.now() + awayMs + phoneClockJumpMs);
  emitAppState('active');
  await settle();
}

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  setServerAndPhone(MORNING_18);
  held.isTourRunning = false;
  held.prefs = DEFAULT_PREFERENCES;
  held.writes = 0;
  held.readFailure = null;
  held.readGate = null;
  consumeSetupJustFinished();
  vi.mocked(logAction).mockClear();
  router.push.mockClear();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  cleanupHooks();
  vi.useRealTimers();
  warn.mockRestore();
});

describe('once a Manila day, on the server clock', () => {
  it('shows a card on the first cold launch of the day and remembers it before drawing', async () => {
    const hook = await openApp();
    expect(hook.result.card?.text).toEqual(expect.any(String));
    expect(held.prefs.inspiration.lastShownDay).toBe('2026-12-18');
    expect(held.prefs.inspiration.recentIds).toEqual([hook.result.card?.id]);
    expect(logAction).toHaveBeenCalledWith('Inspiration › Shown');
  });

  it('shows nothing on a second launch the same Manila day', async () => {
    (await openApp()).unmount();
    setServerAndPhone(manilaEpoch(2026, 12, 18, 23, 59));
    expect((await openApp()).result.card).toBeNull();
    expect(held.writes).toBe(1);
  });

  it('shows again from Manila midnight, while the phone (New York in tests) is still on the 18th', async () => {
    setInspiration({ lastShownDay: '2026-12-18', recentIds: ['quote:1'] });
    setServerAndPhone(manilaEpoch(2026, 12, 19, 0, 5));
    expect((await openApp()).result.card).not.toBeNull();
    expect(held.prefs.inspiration.lastShownDay).toBe('2026-12-19');
  });

  it('ignores the phone set three days ahead: the server says it is still the same day', async () => {
    setInspiration({ lastShownDay: '2026-12-18', recentIds: ['quote:1'] });
    vi.setSystemTime(MORNING_18 + 3 * 24 * 60 * MINUTE);
    held.serverNow = MORNING_18 + 2 * 60 * MINUTE;
    expect((await openApp()).result.card).toBeNull();
    expect(held.writes).toBe(0);
  });

  it('does not skip a day when the phone is set back: the server says it is a new day', async () => {
    setInspiration({ lastShownDay: '2026-12-18', recentIds: ['quote:1'] });
    vi.setSystemTime(MORNING_18 - 24 * 60 * MINUTE);
    held.serverNow = manilaEpoch(2026, 12, 19, 8, 0);
    expect((await openApp()).result.card).not.toBeNull();
  });
});

describe('a return from the background', () => {
  it('shows nothing on a long return later the same Manila day', async () => {
    const hook = await openApp();
    hook.result.dismiss();
    await returnAfter(10 * 60 * MINUTE); // 07:00 → 17:00, still the 18th
    expect(hook.result.card).toBeNull();
    expect(held.writes).toBe(1);
  });

  it('shows after a night in the background (a new Manila day, 30 minutes or more away)', async () => {
    setServerAndPhone(manilaEpoch(2026, 12, 18, 22, 0));
    const hook = await openApp();
    hook.result.dismiss();
    await returnAfter(10 * 60 * MINUTE); // 22:00 on the 18th → 08:00 on the 19th
    expect(hook.result.card).not.toBeNull();
    expect(held.prefs.inspiration.lastShownDay).toBe('2026-12-19');
  });

  it('does not count a return under 30 minutes, even across midnight; one of 30 minutes counts', async () => {
    setServerAndPhone(manilaEpoch(2026, 12, 18, 23, 50));
    const hook = await openApp();
    hook.result.dismiss();
    await returnAfter(20 * MINUTE); // 00:10 on the 19th, 20 minutes away
    expect(hook.result.card).toBeNull();
    await returnAfter(30 * MINUTE);
    expect(hook.result.card).not.toBeNull();
  });

  it('times the gap on the server clock: the phone jumping 2 hours does not make 5 minutes a long return', async () => {
    setServerAndPhone(manilaEpoch(2026, 12, 18, 23, 58));
    const hook = await openApp();
    hook.result.dismiss();
    await returnAfter(5 * MINUTE, 2 * 60 * MINUTE);
    expect(hook.result.card).toBeNull();
    expect(held.writes).toBe(1);
  });

  it('never stacks a second card over one still on screen', async () => {
    setServerAndPhone(manilaEpoch(2026, 12, 18, 23, 50));
    const hook = await openApp();
    const first = hook.result.card;
    await returnAfter(45 * MINUTE); // a new day, long enough, but the first card is still up
    expect(hook.result.card).toBe(first);
    expect(held.writes).toBe(1);
  });
});

describe('when it steps aside', () => {
  it('never shows, and writes nothing, when turned off', async () => {
    setInspiration({ isOn: false });
    const hook = await openApp();
    expect(hook.result.card).toBeNull();
    await returnAfter(24 * 60 * MINUTE);
    expect(hook.result.card).toBeNull();
    expect(held.writes).toBe(0);
  });

  it('does not show while the tour runs, and does not use up the day', async () => {
    held.isTourRunning = true;
    expect((await openApp()).result.card).toBeNull();
    expect(held.prefs.inspiration.lastShownDay).toBeNull();
    expect(held.writes).toBe(0);
  });

  it('skips the open in which setup just finished, then shows on the next open', async () => {
    markSetupJustFinished();
    const afterSetup = await openApp();
    expect(afterSetup.result.card).toBeNull();
    expect(held.writes).toBe(0);
    afterSetup.unmount();
    expect((await openApp()).result.card).not.toBeNull();
  });

  it('opens the app as usual when the preferences cannot be read (no card, no crash)', async () => {
    held.readFailure = new Error('disk unavailable');
    expect((await openApp()).result.card).toBeNull();
    expect(warn).toHaveBeenCalledWith('[reviewer] daily inspiration not shown', expect.any(Error));
  });
});

describe('closing the card and leaving', () => {
  it('"Change or turn off" closes the card and opens Settings', async () => {
    const hook = await openApp();
    hook.result.openSettings();
    expect(hook.result.card).toBeNull();
    expect(router.push).toHaveBeenCalledWith('/settings');
  });

  it('removes its AppState listener on unmount and sets nothing when a slow read lands after it', async () => {
    const gate = deferred<void>();
    held.readGate = gate.promise;
    const before = countAppStateListeners();
    const hook = renderHook(() => useDailyInspiration());
    expect(countAppStateListeners()).toBe(before + 1);
    hook.unmount();
    expect(countAppStateListeners()).toBe(before);
    gate.resolve();
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});
