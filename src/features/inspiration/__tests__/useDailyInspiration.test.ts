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
const { requestCurrentQuote } = await import('../currentQuoteRequest');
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
  // The rules below are the once-a-day choice; the default (every open) has its own describe.
  held.prefs = { ...DEFAULT_PREFERENCES, inspiration: { ...DEFAULT_PREFERENCES.inspiration, showMode: 'once_a_day' } };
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

describe('once a day choice, on the server clock', () => {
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

describe('every open choice (the default)', () => {
  beforeEach(() => setInspiration({ showMode: 'every_open' }));

  it('shows at every cold launch, sign-in and long return of the same Manila day', async () => {
    const first = await openApp();
    expect(first.result.card).not.toBeNull();
    first.unmount();
    const second = await openApp();
    expect(second.result.card).not.toBeNull();
    second.result.dismiss();
    await returnAfter(40 * MINUTE);
    expect(second.result.card).not.toBeNull();
  });

  it('shows the same quote at every open of one Manila day, and writes the day only once', async () => {
    const first = await openApp();
    const quote = first.result.card;
    first.unmount();
    for (let open = 0; open < 3; open += 1) {
      setServerAndPhone(MORNING_18 + (open + 1) * 60 * MINUTE);
      const again = await openApp();
      expect(again.result.card).toEqual(quote);
      again.unmount();
    }
    expect(held.writes).toBe(1);
    expect(held.prefs.inspiration.recentIds).toEqual([quote?.id]);
  });

  it('shows a different quote the next Manila day, and adds it to the history once', async () => {
    const first = await openApp();
    const quote = first.result.card;
    first.unmount();
    setServerAndPhone(manilaEpoch(2026, 12, 19, 8, 0));
    const next = await openApp();
    expect(next.result.card).not.toBeNull();
    expect(next.result.card?.id).not.toBe(quote?.id);
    next.unmount();
    expect((await openApp()).result.card?.id).toBe(next.result.card?.id);
    expect(held.prefs.inspiration.lastShownDay).toBe('2026-12-19');
    expect(held.prefs.inspiration.recentIds).toEqual([next.result.card?.id, quote?.id]);
  });

  it('keeps the history whole when the quote that finished a cycle is shown again the same day', async () => {
    setInspiration({ lastShownDay: '2026-12-18', quoteShownAt: MORNING_18 - 60 * MINUTE, recentIds: ['quote:2', 'quote:3', 'quote:1'].reverse() });
    // quote:1 is the newest and the history holds every quote: a repeat must not start a new cycle.
    const hook = await openApp();
    expect(hook.result.card?.id).toBe('quote:1');
    expect(held.prefs.inspiration.recentIds).toEqual(['quote:1', 'quote:3', 'quote:2']);
    expect(held.writes).toBe(0);
  });

  it('still never shows while the tour runs or when turned off', async () => {
    held.isTourRunning = true;
    expect((await openApp()).result.card).toBeNull();
    held.isTourRunning = false;
    setInspiration({ isOn: false });
    expect((await openApp()).result.card).toBeNull();
    expect(held.writes).toBe(0);
  });
});

describe('the quote lasts 12 hours from when it was first shown (server clock)', () => {
  beforeEach(() => setInspiration({ showMode: 'every_open' }));
  const HOUR = 60 * MINUTE;

  it('is the same quote at 11 hours 59 minutes and a new one at 12 hours', async () => {
    const first = await openApp();
    const quote = first.result.card;
    first.unmount();
    setServerAndPhone(MORNING_18 + 12 * HOUR - MINUTE);
    const before = await openApp();
    expect(before.result.card).toEqual(quote);
    expect(held.writes).toBe(1);
    before.unmount();
    setServerAndPhone(MORNING_18 + 12 * HOUR);
    const after = await openApp();
    expect(after.result.card).not.toBeNull();
    expect(after.result.card?.id).not.toBe(quote?.id);
    expect(held.prefs.inspiration.quoteShownAt).toBe(MORNING_18 + 12 * HOUR);
    expect(held.prefs.inspiration.recentIds).toEqual([after.result.card?.id, quote?.id]);
  });

  it('keeps the quote past Manila midnight until the 12 hours are over, moving only the day', async () => {
    setServerAndPhone(manilaEpoch(2026, 12, 18, 22, 0));
    const first = await openApp();
    const quote = first.result.card;
    first.unmount();
    setServerAndPhone(manilaEpoch(2026, 12, 19, 9, 0));
    const next = await openApp();
    expect(next.result.card).toEqual(quote);
    expect(held.prefs.inspiration.lastShownDay).toBe('2026-12-19');
    expect(held.prefs.inspiration.quoteShownAt).toBe(manilaEpoch(2026, 12, 18, 22, 0));
    expect(held.writes).toBe(2);
  });

  it('does not follow the phone clock: a phone set days ahead or back changes nothing, only the server time counts', async () => {
    const first = await openApp();
    const quote = first.result.card;
    first.unmount();
    // Two hours later by the server, but the phone says three days later.
    held.serverNow = MORNING_18 + 2 * HOUR;
    vi.setSystemTime(MORNING_18 + 3 * 24 * HOUR);
    const ahead = await openApp();
    expect(ahead.result.card).toEqual(quote);
    ahead.unmount();
    // Twelve hours later by the server, but the phone was set back a day.
    held.serverNow = MORNING_18 + 12 * HOUR;
    vi.setSystemTime(MORNING_18 - 24 * HOUR);
    const back = await openApp();
    expect(back.result.card?.id).not.toBe(quote?.id);
  });

  it('is not changed by switching between the two show choices', async () => {
    const first = await openApp();
    const quote = first.result.card;
    first.unmount();
    setInspiration({ showMode: 'once_a_day' });
    setServerAndPhone(MORNING_18 + 3 * HOUR);
    expect((await openApp()).result.card).toBeNull();
    setInspiration({ showMode: 'every_open' });
    setServerAndPhone(MORNING_18 + 4 * HOUR);
    expect((await openApp()).result.card).toEqual(quote);
    // Once a day on the next Manila day, inside the 12 hours: the card shows, with the same quote.
    setServerAndPhone(manilaEpoch(2026, 12, 18, 22, 0));
    held.prefs = { ...held.prefs, inspiration: { ...held.prefs.inspiration, quoteShownAt: manilaEpoch(2026, 12, 18, 21, 0) } };
    setInspiration({ showMode: 'once_a_day' });
    setServerAndPhone(manilaEpoch(2026, 12, 19, 8, 0));
    expect((await openApp()).result.card).toEqual(quote);
  });

  it('once a day: a second open the same Manila day shows nothing, even after the 12 hours made a new quote', async () => {
    setInspiration({ showMode: 'once_a_day' });
    const first = await openApp();
    expect(first.result.card).not.toBeNull();
    first.unmount();
    setServerAndPhone(MORNING_18 + 13 * HOUR); // 20:00 on the 18th: a new quote is due, but the day was used
    expect((await openApp()).result.card).toBeNull();
    expect(held.writes).toBe(1);
  });

  it('once a day: a quote made new by an every-open show earlier the same day still uses up the day', async () => {
    const first = await openApp();
    first.unmount();
    setServerAndPhone(MORNING_18 + 12 * HOUR + 30 * MINUTE);
    const second = await openApp();
    expect(second.result.card).not.toBeNull();
    second.unmount();
    setInspiration({ showMode: 'once_a_day' });
    setServerAndPhone(MORNING_18 + 14 * HOUR);
    expect((await openApp()).result.card).toBeNull();
  });
});

describe("See the current quote (on demand from Settings)", () => {
  it("opens today's remembered quote with no extra write, whatever the choice", async () => {
    const hook = await openApp();
    const quote = hook.result.card;
    hook.result.dismiss();
    requestCurrentQuote();
    await settle();
    expect(hook.result.card).toEqual(quote);
    expect(held.writes).toBe(1);
  });

  it('picks and remembers a quote when none was shown yet today, even with Daily inspiration off', async () => {
    setInspiration({ isOn: false });
    const hook = await openApp();
    expect(hook.result.card).toBeNull();
    requestCurrentQuote();
    await settle();
    expect(hook.result.card).not.toBeNull();
    expect(held.prefs.inspiration.lastShownDay).toBe('2026-12-18');
    expect(held.prefs.inspiration.recentIds).toEqual([hook.result.card?.id]);
    expect(held.prefs.inspiration.isOn).toBe(false);
  });

  it('shows the quote the opens show, and a new one once its 12 hours are over', async () => {
    const hook = await openApp();
    const quote = hook.result.card;
    hook.result.dismiss();
    setServerAndPhone(MORNING_18 + 12 * 60 * MINUTE);
    requestCurrentQuote();
    await settle();
    expect(hook.result.card?.id).not.toBe(quote?.id);
    expect(held.prefs.inspiration.quoteShownAt).toBe(MORNING_18 + 12 * 60 * MINUTE);
  });

  it('never stacks on a card already up, and its Settings link only closes it (it is already in Settings)', async () => {
    const hook = await openApp();
    hook.result.dismiss();
    requestCurrentQuote();
    await settle();
    const card = hook.result.card;
    requestCurrentQuote();
    await settle();
    expect(hook.result.card).toBe(card);
    hook.result.openSettings();
    expect(hook.result.card).toBeNull();
    expect(router.push).not.toHaveBeenCalled();
  });

  it('stops listening when the host unmounts', async () => {
    const hook = await openApp();
    hook.result.dismiss();
    hook.unmount();
    requestCurrentQuote();
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});
