import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const store = new Map<string, string>();
const appStateListeners: Array<(state: string) => void> = [];

vi.mock('expo-secure-store', () => ({
  getItemAsync: vi.fn((key: string) => Promise.resolve(store.get(key) ?? null)),
  setItemAsync: vi.fn((key: string, value: string) => {
    store.set(key, value);
    return Promise.resolve();
  }),
}));
vi.mock('react-native', () => ({
  AppState: {
    addEventListener: (_: string, listener: (state: string) => void) => {
      appStateListeners.push(listener);
      return { remove: () => appStateListeners.splice(appStateListeners.indexOf(listener), 1) };
    },
  },
}));

const KEY = 'reviewer.clock';
const SERVER = Date.UTC(2026, 11, 5, 4, 0, 0);
const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const header = (ms: number) => new Date(ms).toUTCString();

let mono = 0;
const kept = () => JSON.parse(store.get(KEY) ?? '{}') as { floor: number; skew: number; phoneAt: number | null };
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

async function launch() {
  vi.resetModules();
  const clock = await import('../serverClock');
  const record = await import('../clockRecordStore');
  const running = await import('../clockKeeper');
  return { clock, keeper: { ...record, ...running } };
}

beforeEach(() => {
  store.clear();
  appStateListeners.length = 0;
  mono = 10_000;
  vi.spyOn(performance, 'now').mockImplementation(() => mono);
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(SERVER);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('the time kept on the phone', () => {
  it('is read back at launch, so a clock set back cannot take time behind it', async () => {
    store.set(KEY, JSON.stringify({ floor: SERVER, skew: 0, phoneAt: SERVER }));
    const { clock, keeper } = await launch();
    vi.setSystemTime(SERVER - 9 * DAY);
    await keeper.loadClockFloor();
    expect(clock.serverNow()).toBe(SERVER);
  });

  it('is saved when the API answers, and not overwritten by a clock set back before it was read', async () => {
    store.set(KEY, JSON.stringify({ floor: SERVER, skew: 0 }));
    const { clock, keeper } = await launch();
    vi.setSystemTime(SERVER - 9 * DAY);
    const stop = keeper.startClockKeeper();
    // The first save asked for lands only after the saved time has been read.
    clock.noteServerDate(header(SERVER + 10 * MIN), mono, mono);
    await flush();
    expect(kept().floor).toBe(SERVER + 10 * MIN + 500);
    stop();
  });

  it('is saved at most once a minute while open, and when the app leaves the foreground', async () => {
    const { clock, keeper } = await launch();
    const stop = keeper.startClockKeeper();
    clock.noteServerDate(header(SERVER), mono, mono);
    await flush();
    const first = kept().floor;

    mono += 20_000;
    clock.noteServerDate(header(SERVER + 20_000), mono, mono);
    await flush();
    expect(kept().floor).toBe(first);

    mono += 60_000;
    vi.advanceTimersByTime(60_000);
    await flush();
    expect(kept().floor).toBeGreaterThan(first);

    mono += 10_000;
    appStateListeners.forEach((listener) => listener('background'));
    await flush();
    expect(kept().floor).toBe(Math.floor(clock.serverNow()));
    stop();
  });

  it('brings the skew back too, so an offline launch on a phone that runs fast reads the server’s time', async () => {
    store.set(KEY, JSON.stringify({ floor: SERVER - 10 * MIN, skew: 60 * MIN }));
    const { clock, keeper } = await launch();
    vi.setSystemTime(SERVER + 60 * MIN);
    await keeper.loadClockFloor();
    expect(clock.serverNow()).toBe(SERVER);
  });

  it('does not save on inactive, only when the app goes to the background', async () => {
    const { clock, keeper } = await launch();
    const stop = keeper.startClockKeeper();
    clock.noteServerDate(header(SERVER), mono, mono);
    await flush();
    const first = kept().floor;
    mono += 10_000;
    appStateListeners.forEach((listener) => listener('inactive'));
    await flush();
    expect(kept().floor).toBe(first);
    appStateListeners.forEach((listener) => listener('background'));
    await flush();
    expect(kept().floor).toBe(first + 10_000);
    stop();
  });

  it('keeps what the phone’s own clock read at the answer, not at the save', async () => {
    const { clock, keeper } = await launch();
    const stop = keeper.startClockKeeper();
    clock.noteServerDate(header(SERVER), mono, mono);
    await flush();
    vi.setSystemTime(SERVER + 12 * 60 * MIN); // wrongly set forward, then saved again on leaving
    appStateListeners.forEach((listener) => listener('background'));
    await flush();
    expect(kept().phoneAt).toBe(SERVER);
    stop();
  });

  it('saves the skew the API measured', async () => {
    const { clock, keeper } = await launch();
    const stop = keeper.startClockKeeper();
    vi.setSystemTime(SERVER + 90 * MIN);
    clock.noteServerDate(header(SERVER), mono, mono);
    await flush();
    expect(Math.abs(kept().skew - 90 * MIN)).toBeLessThanOrEqual(500);
    stop();
  });

  it('starts from the floor alone when what was kept cannot be read', async () => {
    store.set(KEY, 'garbage');
    const { clock, keeper } = await launch();
    await keeper.loadClockFloor();
    expect(clock.serverNow()).toBe(SERVER);
  });

  it('tells the listeners (reminders, the server read) when the phone’s clock was set back while the app was away', async () => {
    const { clock, keeper } = await launch();
    clock.noteServerDate(header(SERVER), mono, mono);
    const told = vi.fn();
    clock.onSkewChanged(told);
    const stop = keeper.startClockKeeper();
    vi.setSystemTime(SERVER - 3 * 60 * MIN);
    appStateListeners.forEach((listener) => listener('active'));
    expect(told).toHaveBeenCalledTimes(1);
    stop();
  });
});
