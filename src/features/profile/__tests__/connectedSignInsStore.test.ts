import { describe, expect, it, vi } from 'vitest';

import { OfflineError } from '@/api/errors';

const { ConnectedSignInsStore } = await import('../connectedSignInsStore');
type Deps = ConstructorParameters<typeof ConnectedSignInsStore>[0];
type Outcome = Awaited<ReturnType<Deps['link']>>;

const apple = { provider: 'apple' as const, email: null, linkedAt: null };
const google = { provider: 'google' as const, email: null, linkedAt: null };

/** A promise the test settles by hand, to put an answer before or after the screen goes. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (err: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

function setup(over: Partial<Deps> = {}) {
  const deps: Deps = {
    fetchLinks: vi.fn(async () => [apple]),
    link: vi.fn(async () => ({ kind: 'linked', provider: 'google', links: [apple, google] }) as Outcome),
    move: vi.fn(async () => ({ kind: 'linked', provider: 'google', links: [apple, google] }) as Outcome),
    resume: vi.fn(async () => null),
    ...over,
  };
  const store = new ConnectedSignInsStore(deps);
  const heard = vi.fn();
  store.subscribe(heard);
  return { store, deps, heard };
}

describe('reading the list', () => {
  it('shows loading, then the links', async () => {
    const { store } = setup();
    expect(store.getState().status).toBe('loading');
    store.attach();
    await tick();
    expect(store.getState()).toMatchObject({ status: 'ready', links: [apple] });
  });

  it('says offline for the network and error for anything else, and reads again on retry', async () => {
    const fetchLinks = vi
      .fn<Deps['fetchLinks']>()
      .mockRejectedValueOnce(new OfflineError())
      .mockRejectedValueOnce(new Error('500'))
      .mockResolvedValueOnce([]);
    const { store } = setup({ fetchLinks });
    store.attach();
    await tick();
    expect(store.getState().status).toBe('offline');

    store.retry();
    await tick();
    expect(store.getState().status).toBe('error');

    store.retry();
    await tick();
    expect(store.getState()).toMatchObject({ status: 'ready', links: [] });
  });

  it('aborts the request when the screen goes, and stores nothing from a late answer', async () => {
    const pending = deferred<Array<typeof apple>>();
    let seen!: AbortSignal;
    const { store, heard } = setup({
      fetchLinks: vi.fn((signal: AbortSignal) => {
        seen = signal;
        return pending.promise;
      }),
    });
    const detach = store.attach();
    await tick();
    heard.mockClear();

    detach();
    expect(seen.aborted).toBe(true);

    pending.resolve([apple]);
    await tick();
    expect(store.getState().status).toBe('loading');
    expect(heard).not.toHaveBeenCalled();
  });

  it('does not start what a mount undone at once would throw away', async () => {
    const { store, deps } = setup();
    store.attach()();
    store.attach();
    await tick();
    expect(deps.fetchLinks).toHaveBeenCalledTimes(1);
    expect(deps.resume).toHaveBeenCalledTimes(1);
  });
});

describe('linking', () => {
  it('replaces the list from the answer and reads nothing again', async () => {
    const { store, deps } = setup();
    store.attach();
    await tick();

    store.link('google');
    expect(store.getState().linking).toBe('google');
    await tick();

    expect(store.getState()).toMatchObject({
      linking: null,
      links: [apple, google],
      note: { tone: 'success', text: 'Google linked. Continue with Google now opens this account.' },
    });
    expect(deps.fetchLinks).toHaveBeenCalledTimes(1);
  });

  it('ignores a second tap while one is running, on either row', async () => {
    const running = deferred<Outcome>();
    const { store, deps } = setup({ link: vi.fn(() => running.promise) });
    store.attach();
    await tick();

    store.link('google');
    store.link('google');
    store.link('apple');
    expect(deps.link).toHaveBeenCalledTimes(1);

    running.resolve({ kind: 'cancelled' });
    await tick();
    expect(store.getState().linking).toBeNull();
  });

  it('changes nothing when the student backs out', async () => {
    const { store } = setup({ link: vi.fn(async () => ({ kind: 'cancelled' }) as Outcome) });
    store.attach();
    await tick();
    store.link('google');
    await tick();
    expect(store.getState()).toMatchObject({ links: [apple], note: null, dialog: null, move: null, linking: null });
  });

  it('puts a titled refusal in a dialog and an untitled one on the screen', async () => {
    const outcomes: Outcome[] = [
      { kind: 'notice', title: 'This Google account cannot be linked', body: 'Nothing was changed.' },
      { kind: 'notice', title: null, body: 'Too many tries. Wait a minute, then try again.' },
    ];
    const { store } = setup({ link: vi.fn(async () => outcomes.shift()!) });
    store.attach();
    await tick();

    store.link('google');
    await tick();
    expect(store.getState().dialog).toEqual({ title: 'This Google account cannot be linked', body: 'Nothing was changed.' });
    expect(store.getState().note).toBeNull();

    store.dismissDialog();
    store.link('google');
    await tick();
    expect(store.getState().note).toEqual({ tone: 'error', text: 'Too many tries. Wait a minute, then try again.' });
    expect(store.getState().dialog).toBeNull();
  });

  it('drops a link that finishes after the screen went', async () => {
    const running = deferred<Outcome>();
    const { store, heard } = setup({ link: vi.fn(() => running.promise) });
    const detach = store.attach();
    await tick();
    store.link('google');
    heard.mockClear();

    detach();
    running.resolve({ kind: 'linked', provider: 'google', links: [apple, google] });
    await tick();

    expect(store.getState().links).toEqual([apple]);
    expect(heard).not.toHaveBeenCalled();
  });
});

describe('moving off an empty account', () => {
  const offer: Outcome = { kind: 'move', provider: 'google', moveToken: 'm'.repeat(43) };

  it('waits for the student, and keeping both changes nothing and calls nothing', async () => {
    const { store, deps } = setup({ link: vi.fn(async () => offer) });
    store.attach();
    await tick();
    store.link('google');
    await tick();
    expect(store.getState().move).toEqual({ provider: 'google', moveToken: 'm'.repeat(43) });

    store.cancelMove();
    expect(store.getState()).toMatchObject({ move: null, links: [apple], linking: null });
    expect(deps.move).not.toHaveBeenCalled();
  });

  it('on yes, sends the token once and replaces the list from the answer', async () => {
    const { store, deps } = setup({ link: vi.fn(async () => offer) });
    store.attach();
    await tick();
    store.link('google');
    await tick();

    store.confirmMove();
    expect(store.getState()).toMatchObject({ linking: 'google', move: null });
    store.confirmMove();
    await tick();

    expect(deps.move).toHaveBeenCalledTimes(1);
    expect(deps.move).toHaveBeenCalledWith('google', 'm'.repeat(43), expect.any(AbortSignal));
    expect(store.getState()).toMatchObject({ linking: null, links: [apple, google] });
    expect(deps.fetchLinks).toHaveBeenCalledTimes(1);
  });

  it('confirm does nothing without an offer', async () => {
    const { store, deps } = setup();
    store.attach();
    await tick();
    store.confirmMove();
    expect(deps.move).not.toHaveBeenCalled();
  });
});

describe('an Apple link that was left waiting', () => {
  it('finishes it in place and skips the read', async () => {
    const { store, deps } = setup({
      resume: vi.fn(async () => ({ kind: 'linked', provider: 'apple', links: [apple, google] }) as Outcome),
    });
    store.attach();
    await tick();
    expect(store.getState()).toMatchObject({ status: 'ready', links: [apple, google], note: { tone: 'success' } });
    expect(deps.fetchLinks).not.toHaveBeenCalled();
  });

  it('shows what went wrong with it, and still reads the list', async () => {
    const { store, deps } = setup({
      resume: vi.fn(async () => ({ kind: 'notice', title: null, body: 'That Apple sign-in took too long. Try again.' }) as Outcome),
    });
    store.attach();
    await tick();
    expect(store.getState()).toMatchObject({ status: 'ready', links: [apple], note: { tone: 'error' } });
    expect(deps.fetchLinks).toHaveBeenCalledTimes(1);
  });

  it('still reads the list when finishing it threw', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { store } = setup({ resume: vi.fn(async () => Promise.reject(new Error('x'))) });
    store.attach();
    await tick();
    expect(store.getState().status).toBe('ready');
  });
});

describe('QA gaps (T6)', () => {
  const appleOffer: Outcome = { kind: 'move', provider: 'apple', moveToken: 'a'.repeat(43) };

  it('offers the move when an Apple link finished after a cold start found an empty account, and still reads the list', async () => {
    const { store, deps } = setup({ resume: vi.fn(async () => appleOffer) });
    store.attach();
    await tick();
    expect(store.getState()).toMatchObject({ status: 'ready', links: [apple], move: { provider: 'apple', moveToken: 'a'.repeat(43) } });
    expect(deps.fetchLinks).toHaveBeenCalledTimes(1);

    store.confirmMove();
    await tick();
    expect(deps.move).toHaveBeenCalledWith('apple', 'a'.repeat(43), expect.any(AbortSignal));
  });

  it('drops a move answer that arrives after the screen went', async () => {
    const running = deferred<Outcome>();
    const { store, heard } = setup({ link: vi.fn(async () => appleOffer), move: vi.fn(() => running.promise) });
    const detach = store.attach();
    await tick();
    store.link('apple');
    await tick();
    store.confirmMove();
    heard.mockClear();

    detach();
    running.resolve({ kind: 'linked', provider: 'apple', links: [apple, google] });
    await tick();

    expect(store.getState().links).toEqual([apple]);
    expect(heard).not.toHaveBeenCalled();
  });

  it('forgets an unanswered move offer when the student leaves and comes back', async () => {
    const { store, deps } = setup({ link: vi.fn(async () => appleOffer) });
    const detach = store.attach();
    await tick();
    store.link('apple');
    await tick();
    expect(store.getState().move).not.toBeNull();

    detach();
    store.attach();
    await tick();
    expect(store.getState().move).toBeNull();
    store.confirmMove();
    expect(deps.move).not.toHaveBeenCalled();
  });
});

describe('a flow that breaks its promise not to throw', () => {
  it('frees the row and says something went wrong', async () => {
    const { store } = setup({ link: vi.fn(() => Promise.reject(new Error('x'))) });
    store.attach();
    await tick();
    store.link('google');
    await tick();
    expect(store.getState()).toMatchObject({ linking: null, note: { tone: 'error', text: 'Something went wrong. Try again.' } });
  });
});
