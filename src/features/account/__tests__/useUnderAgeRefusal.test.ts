import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
const keystore = vi.hoisted(() => ({
  setItemAsync: vi.fn(async () => undefined),
  getItem: vi.fn((): string | null => null),
  deleteItemAsync: vi.fn(async () => undefined),
}));
vi.mock('expo-secure-store', () => keystore);

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { useUnderAgeRefusal } = await import('../hooks/useUnderAgeRefusal');
const { clearUnderAgeBlock, parseRefusalStamp, isRefusalActive, UNDER_AGE_REFUSAL_MS } = await import('../underAgeBlock');
const { noteServerDate } = await import('@/lib/serverClock');

const NOW = new Date('2026-12-16T04:00:00Z').getTime();
const HOUR = 60 * 60 * 1000;
const kept = (refusedAt: unknown) => JSON.stringify({ refusedAt });

const KEY = 'reviewer.underAgeRefusal';

/** An answer from the API sets the clock, as in a launch that has been online. */
const answerFromServer = () => noteServerDate(new Date(vi.getMockedSystemTime() ?? NOW).toUTCString(), 0, 0);

beforeEach(() => {
  vi.clearAllMocks();
  keystore.getItem.mockReturnValue(null);
  vi.useFakeTimers({ now: NOW });
  clearUnderAgeBlock();
});
afterEach(() => {
  cleanupHooks();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('the under-11 refusal kept on the phone', () => {
  it('is not there on a phone that never refused', () => {
    const hook = renderHook(() => useUnderAgeRefusal());
    expect(hook.result.checkBlocked()).toBe(false);
    expect(keystore.deleteItemAsync).not.toHaveBeenCalled();
  });

  it('a fresh refusal blocks at once and keeps only its time', () => {
    const hook = renderHook(() => useUnderAgeRefusal());
    hook.result.recordRefusal();
    expect(hook.result.checkBlocked()).toBe(true);
    expect(keystore.setItemAsync).toHaveBeenCalledExactlyOnceWith(KEY, kept(NOW));
  });

  it('a refusal kept 23 hours ago still blocks after a relaunch', () => {
    keystore.getItem.mockReturnValue(kept(NOW - 23 * HOUR));
    expect(renderHook(() => useUnderAgeRefusal()).result.checkBlocked()).toBe(true);
  });

  it('ignores a keystore that cannot be read', () => {
    keystore.getItem.mockImplementation(() => {
      throw new Error('keychain locked');
    });
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(renderHook(() => useUnderAgeRefusal()).result.checkBlocked()).toBe(false);
  });

  it.each([['not JSON', 'garbage{'], ['a bare number', '1765857600000'], ['no time', '{}'], ['a text time', kept('yesterday')], ['a negative time', kept(-5)], ['null', 'null']])(
    'ignores a corrupt value (%s) and blocks nobody, even before the server has answered',
    (_name, raw) => {
      keystore.getItem.mockReturnValue(raw);
      const hook = renderHook(() => useUnderAgeRefusal());
      expect(hook.result.checkBlocked()).toBe(false);
      expect(keystore.deleteItemAsync).toHaveBeenCalledWith(KEY);
    },
  );

  it('memory holds across hook instances in one launch, with the keystore read only once', () => {
    renderHook(() => useUnderAgeRefusal()).result.recordRefusal();
    const second = renderHook(() => useUnderAgeRefusal());
    expect(second.result.checkBlocked()).toBe(true);
    expect(keystore.getItem).toHaveBeenCalledTimes(0);
    clearUnderAgeBlock();
    keystore.getItem.mockReturnValue(kept(NOW));
    expect(renderHook(() => useUnderAgeRefusal()).result.checkBlocked()).toBe(true);
    expect(keystore.getItem).toHaveBeenCalledTimes(1);
  });

  it('a failed write does not stop the block for this run', async () => {
    keystore.setItemAsync.mockRejectedValueOnce(new Error('disk full'));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const hook = renderHook(() => useUnderAgeRefusal());
    hook.result.recordRefusal();
    expect(hook.result.checkBlocked()).toBe(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(warn).toHaveBeenCalled();
  });
});

describe('once the server has answered in this launch', () => {
  beforeEach(() => {
    answerFromServer();
  });

  it('a refusal 24 hours old or more is gone, and is wiped from the phone', () => {
    keystore.getItem.mockReturnValue(kept(NOW - 24 * HOUR));
    const hook = renderHook(() => useUnderAgeRefusal());
    expect(hook.result.checkBlocked()).toBe(false);
    expect(keystore.deleteItemAsync).toHaveBeenCalledWith(KEY);
  });

  it('clears itself while the app stays open: a tap after 24 hours finds no block', () => {
    const hook = renderHook(() => useUnderAgeRefusal());
    hook.result.recordRefusal();
    vi.setSystemTime(NOW + 24 * HOUR - 1000);
    expect(hook.result.checkBlocked()).toBe(true);
    vi.setSystemTime(NOW + 24 * HOUR + 1000);
    expect(hook.result.checkBlocked()).toBe(false);
    expect(keystore.deleteItemAsync).toHaveBeenCalledWith(KEY);
  });

  it('a time in the future counts from now, is rewritten, and holds 24 hours at most', () => {
    keystore.getItem.mockReturnValue(kept(NOW + 30 * 24 * HOUR));
    const hook = renderHook(() => useUnderAgeRefusal());
    expect(hook.result.checkBlocked()).toBe(true);
    // The server's `Date` header is whole seconds; the clock takes the middle of the second.
    expect(keystore.setItemAsync).toHaveBeenCalledWith(KEY, kept(NOW + 500));
    vi.setSystemTime(NOW + 25 * HOUR);
    expect(hook.result.checkBlocked()).toBe(false);
  });

  it('measures on the server clock: a phone two days ahead does not end the refusal', () => {
    vi.setSystemTime(NOW + 48 * HOUR);
    noteServerDate(new Date(NOW).toUTCString(), 0, 0);
    const hook = renderHook(() => useUnderAgeRefusal());
    hook.result.recordRefusal();
    expect(hook.result.checkBlocked()).toBe(true);
  });
});

describe('before the server has answered in this launch', () => {
  it('a phone date moved 25 hours ahead ends the block in memory only and leaves the kept value alone', () => {
    keystore.getItem.mockReturnValue(kept(NOW - 60_000));
    const hook = renderHook(() => useUnderAgeRefusal());
    expect(hook.result.checkBlocked()).toBe(true);
    vi.setSystemTime(NOW + 25 * HOUR);
    expect(hook.result.checkBlocked()).toBe(false);
    expect(keystore.deleteItemAsync).not.toHaveBeenCalled();
    expect(keystore.setItemAsync).not.toHaveBeenCalled();
  });

  it('a stored time in the future counts from now in memory and is not rewritten', () => {
    keystore.getItem.mockReturnValue(kept(NOW + 30 * 24 * HOUR));
    const hook = renderHook(() => useUnderAgeRefusal());
    expect(hook.result.checkBlocked()).toBe(true);
    expect(keystore.setItemAsync).not.toHaveBeenCalled();
    expect(keystore.deleteItemAsync).not.toHaveBeenCalled();
  });

  it('the next refusal overwrites the kept value', () => {
    keystore.getItem.mockReturnValue(kept(NOW - 60_000));
    const hook = renderHook(() => useUnderAgeRefusal());
    vi.setSystemTime(NOW + 25 * HOUR);
    expect(hook.result.checkBlocked()).toBe(false);
    hook.result.recordRefusal();
    expect(keystore.setItemAsync).toHaveBeenCalledExactlyOnceWith(KEY, kept(NOW + 25 * HOUR));
  });
});

describe('the refusal rules', () => {
  it('parses only a finite positive time', () => {
    expect(parseRefusalStamp(kept(NOW))).toBe(NOW);
    expect(parseRefusalStamp(null)).toBeNull();
    expect(parseRefusalStamp(kept(0))).toBeNull();
    expect(parseRefusalStamp(kept(null))).toBeNull();
  });

  it('is active up to, not including, 24 hours', () => {
    expect(isRefusalActive(NOW, NOW + UNDER_AGE_REFUSAL_MS - 1)).toBe(true);
    expect(isRefusalActive(NOW, NOW + UNDER_AGE_REFUSAL_MS)).toBe(false);
    expect(isRefusalActive(null, NOW)).toBe(false);
  });
});
