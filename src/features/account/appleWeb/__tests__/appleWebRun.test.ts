import { beforeEach, describe, expect, it, vi } from 'vitest';

const kept = new Map<string, string>();
vi.mock('expo-secure-store', () => ({
  getItem: (key: string) => kept.get(key) ?? null,
  getItemAsync: async (key: string) => kept.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void kept.set(key, value),
  deleteItemAsync: async (key: string) => void kept.delete(key),
}));
vi.mock('expo-crypto', () => ({ getRandomBytes: (count: number) => new Uint8Array(count).fill(7) }));
const openAuthSessionAsync = vi.fn();
vi.mock('expo-web-browser', () => ({ openAuthSessionAsync }));
vi.mock('@/api/signInLinks', () => ({ startAppleWebLink: vi.fn(), completeAppleWebLink: vi.fn() }));

const STATE = 's'.repeat(43);
const HANDOFF = 'h'.repeat(43);
const BACK = `gradely-reviewer://auth/apple?handoff=${HANDOFF}&state=${STATE}`;
const AUTHORIZE = 'https://appleid.apple.com/auth/authorize?client_id=x';

type Mods = {
  run: typeof import('../appleWebRun');
  stash: typeof import('../appleReturnStash');
  pending: typeof import('../pendingAppleWebSignIn');
};
let m: Mods;

const signal = () => new AbortController().signal;

type TestFlow = import('../appleWebRun').AppleWebFlow<string>;

function flow(mode: 'sign_in' | 'link', over: Partial<TestFlow> = {}) {
  return {
    mode,
    start: vi.fn<TestFlow['start']>(async () => ({ authorizeUrl: AUTHORIZE, state: STATE })),
    redeem: vi.fn<TestFlow['redeem']>(async () => 'done'),
    ...over,
  };
}

beforeEach(async () => {
  vi.resetModules();
  vi.useRealTimers();
  kept.clear();
  openAuthSessionAsync.mockReset();
  m = {
    run: await import('../appleWebRun'),
    stash: await import('../appleReturnStash'),
    pending: await import('../pendingAppleWebSignIn'),
  };
});

describe('runAppleWeb', () => {
  it('writes the waiting record with the flow\'s kind, opens the page, and redeems what comes back', async () => {
    openAuthSessionAsync.mockImplementation(async () => {
      expect(m.pending.pendingAppleMode()).toBe('link');
      return { type: 'success', url: BACK };
    });
    const f = flow('link');

    const outcome = await m.run.runAppleWeb(f, signal());

    expect(outcome).toEqual({ kind: 'redeemed', value: 'done' });
    expect(openAuthSessionAsync).toHaveBeenCalledWith(AUTHORIZE, 'gradely-reviewer://auth/apple');
    expect(f.redeem).toHaveBeenCalledWith(
      { state: STATE, handoff: HANDOFF, codeVerifier: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/) },
      expect.any(AbortSignal),
    );
    expect(kept.size).toBe(0);
  });

  it('is silent and leaves nothing behind when the teacher closes the page', async () => {
    vi.useFakeTimers();
    openAuthSessionAsync.mockResolvedValue({ type: 'cancel' });
    const running = m.run.runAppleWeb(flow('link'), signal());
    await vi.advanceTimersByTimeAsync(500);

    expect(await running).toEqual({ kind: 'silent' });
    expect(kept.size).toBe(0);
  });

  it('picks up the link when Android reports the close before the link', async () => {
    vi.useFakeTimers();
    openAuthSessionAsync.mockImplementation(async () => {
      setTimeout(() => m.stash.stashAppleReturn(BACK), 100);
      return { type: 'dismiss' };
    });
    const running = m.run.runAppleWeb(flow('link'), signal());
    await vi.advanceTimersByTimeAsync(500);

    expect(await running).toEqual({ kind: 'redeemed', value: 'done' });
  });

  it('is silent after a cancel even when an earlier attempt\'s link is still in the stash (AC6)', async () => {
    vi.useFakeTimers();
    m.stash.stashAppleReturn(BACK);
    openAuthSessionAsync.mockResolvedValue({ type: 'dismiss' });
    const f = flow('link');
    const running = m.run.runAppleWeb(f, signal());
    await vi.advanceTimersByTimeAsync(500);

    expect(await running).toEqual({ kind: 'silent' });
    expect(f.redeem).not.toHaveBeenCalled();
    expect(m.stash.hasAppleReturn()).toBe(false);
    expect(kept.size).toBe(0);
  });

  it('hands the start failure back to be worded, and opens no browser', async () => {
    const err = new Error('offline');
    const outcome = await m.run.runAppleWeb(flow('link', { start: vi.fn(async () => Promise.reject(err)) }), signal());

    expect(outcome).toEqual({ kind: 'threw', err });
    expect(openAuthSessionAsync).not.toHaveBeenCalled();
    expect(kept.size).toBe(0);
  });

  it('fails without opening anything when the address is not Apple\'s own page', async () => {
    const outcome = await m.run.runAppleWeb(
      flow('link', { start: vi.fn(async () => ({ authorizeUrl: 'https://evil.example/auth', state: STATE })) }),
      signal(),
    );
    expect(outcome).toEqual({ kind: 'failed' });
    expect(openAuthSessionAsync).not.toHaveBeenCalled();
  });

  it('keeps the link and the record for the next screen when the screen that asked has gone', async () => {
    const gone = new AbortController();
    openAuthSessionAsync.mockImplementation(async () => {
      gone.abort();
      return { type: 'success', url: BACK };
    });
    const f = flow('link');

    expect(await m.run.runAppleWeb(f, gone.signal)).toEqual({ kind: 'silent' });
    expect(f.redeem).not.toHaveBeenCalled();
    expect(m.pending.pendingAppleMode()).toBe('link');

    // The next Settings screen finishes it.
    vi.mocked(f.redeem).mockResolvedValue('later');
    expect(await m.run.finishAppleWebRun(f, m.stash.takeAppleReturn() ?? '', signal())).toEqual({ kind: 'redeemed', value: 'later' });
  });

  it('words a return that says it failed, or that came too late', async () => {
    openAuthSessionAsync.mockResolvedValue({ type: 'success', url: 'gradely-reviewer://auth/apple?error=failed' });
    expect(await m.run.runAppleWeb(flow('link'), signal())).toEqual({ kind: 'failed' });

    openAuthSessionAsync.mockResolvedValue({ type: 'success', url: 'gradely-reviewer://auth/apple?error=expired' });
    expect(await m.run.runAppleWeb(flow('link'), signal())).toEqual({ kind: 'expired' });
  });

  it('is silent on cancel from Apple\'s page', async () => {
    openAuthSessionAsync.mockResolvedValue({ type: 'success', url: 'gradely-reviewer://auth/apple?error=cancelled' });
    expect(await m.run.runAppleWeb(flow('link'), signal())).toEqual({ kind: 'silent' });
  });
});

describe('finishAppleWebRun', () => {
  const waiting = (mode: 'sign_in' | 'link') =>
    m.pending.savePending({ state: STATE, codeVerifier: 'v'.repeat(43), mode, createdAt: Date.now() });

  it('leaves another kind\'s record alone and ignores the link', async () => {
    await waiting('link');
    const f = flow('sign_in');

    expect(await m.run.finishAppleWebRun(f, BACK, signal())).toEqual({ kind: 'ignored' });
    expect(f.redeem).not.toHaveBeenCalled();
    expect(m.pending.pendingAppleMode()).toBe('link');
  });

  it('ignores a link that is not on the Apple path, and one with nothing waiting', async () => {
    const f = flow('link');
    expect(await m.run.finishAppleWebRun(f, 'gradely://class/1', signal())).toEqual({ kind: 'ignored' });
    expect(await m.run.finishAppleWebRun(f, BACK, signal())).toEqual({ kind: 'ignored' });
  });

  it('refuses a state that is not the waiting one, and spends the record', async () => {
    await waiting('link');
    const f = flow('link');
    const other = `gradely-reviewer://auth/apple?handoff=${HANDOFF}&state=${'x'.repeat(43)}`;

    expect(await m.run.finishAppleWebRun(f, other, signal())).toEqual({ kind: 'expired' });
    expect(f.redeem).not.toHaveBeenCalled();
    expect(m.pending.pendingAppleMode()).toBeNull();
  });

  it('hands a thrown redeem back to be worded', async () => {
    await waiting('link');
    const err = new Error('409');
    expect(await m.run.finishAppleWebRun(flow('link', { redeem: vi.fn(async () => Promise.reject(err)) }), BACK, signal())).toEqual({
      kind: 'threw',
      err,
    });
  });
});
