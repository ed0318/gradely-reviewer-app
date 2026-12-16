import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));

vi.mock('../actions', () => ({ signInWithNative: vi.fn() }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { useNativeSignIn } = await import('../hooks/useNativeSignIn');

afterEach(cleanupHooks);

function setup(isRefused: boolean) {
  const runSignIn = vi.fn(async () => {});
  const askAge = vi.fn();
  const request = vi.fn(async () => null);
  const signIn = renderHook(() => useNativeSignIn({ runSignIn, askAge, isMounted: () => true, isRefusedBeforeSheet: () => isRefused })).result;
  return { signIn, runSignIn, askAge, request };
}

describe('Google and Apple on the phone, after an under-11 refusal', () => {
  it('opens the refusal with no credential, and opens no sheet', () => {
    const { signIn, runSignIn, askAge, request } = setup(true);
    signIn('google', request);
    expect(askAge).toHaveBeenCalledWith({ provider: 'blocked' });
    expect(request).not.toHaveBeenCalled();
    expect(runSignIn).not.toHaveBeenCalled();
  });

  it('runs the sheet as usual when nothing was refused', () => {
    const { signIn, runSignIn, askAge, request } = setup(false);
    signIn('apple', request);
    expect(runSignIn).toHaveBeenCalledWith('apple', expect.any(Function));
    expect(askAge).not.toHaveBeenCalled();
  });
});
