import { describe, expect, it, vi } from 'vitest';

vi.mock('../actions', () => ({ signInWithNative: vi.fn(async () => ({ session: 'session', user: 'user' })) }));

const { signInWithNative } = await import('../actions');
const { useNativeSignIn } = await import('../hooks/useNativeSignIn');

const GOOGLE = { provider: 'google', idToken: 'token' } as const;

/** The runner the sign-in form gives: it runs the work it is handed. */
const runSignIn = vi.fn(async (_method: string, work: () => Promise<unknown>) => void (await work()));

describe('Google and Apple on the phone', () => {
  it('opens the sheet, then sends what it returned and nothing else', async () => {
    const request = vi.fn(async () => GOOGLE);
    useNativeSignIn(runSignIn)('google', request);
    await vi.waitFor(() => expect(signInWithNative).toHaveBeenCalledExactlyOnceWith(GOOGLE));
    expect(runSignIn).toHaveBeenCalledWith('google', expect.any(Function));
  });

  it('sends nothing when the person backs out of the sheet', async () => {
    vi.mocked(signInWithNative).mockClear();
    useNativeSignIn(runSignIn)('apple', vi.fn(async () => null));
    await vi.waitFor(() => expect(runSignIn).toHaveBeenCalledWith('apple', expect.any(Function)));
    expect(signInWithNative).not.toHaveBeenCalled();
  });
});
