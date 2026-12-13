import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Android's Apple sign-in and "I'm 16 or older": the API leaves the handoff unspent for 5 minutes when it refuses a
 * first sign-in for the missing confirmation, so confirming sends the same handoff again. Apple's page is only visited
 * again when that fails. A box ticked before going to Apple travels with the waiting record.
 */

vi.mock('expo-secure-store', () => ({ getItem: () => null, getItemAsync: async () => null, setItemAsync: async () => undefined, deleteItemAsync: async () => undefined }));
vi.mock('expo-crypto', () => ({ getRandomBytes: (count: number) => new Uint8Array(count) }));
vi.mock('expo-web-browser', () => ({ openAuthSessionAsync: vi.fn() }));
const redeemAppleWebHandoff = vi.fn();
vi.mock('@/api/auth', () => ({ redeemAppleWebHandoff: (body: unknown) => redeemAppleWebHandoff(body), startAppleWebSignIn: vi.fn() }));
const finishSignIn = vi.fn(async (user: unknown) => ({ session: { kind: 'signed_in' }, user }));
vi.mock('../../actions', () => ({ finishSignIn: (user: unknown) => finishSignIn(user) }));
const runAppleWeb = vi.fn();
const finishAppleWebRun = vi.fn();
vi.mock('../appleWebRun', () => ({
  runAppleWeb: (flow: unknown, signal: unknown) => runAppleWeb(flow, signal),
  finishAppleWebRun: (flow: unknown, url: unknown, signal: unknown) => finishAppleWebRun(flow, url, signal),
}));

const { ApiError } = await import('@/api/errors');
const signIn = await import('../appleWebSignIn');
const { decideAppleReturn } = await import('../appleWebReturn');
const { parsePending } = await import('../pendingAppleWebSignIn');

const BODY = { state: 's'.repeat(43), handoff: 'h'.repeat(43), codeVerifier: 'v'.repeat(43) };
const USER = { id: 'u1' };
const signal = () => new AbortController().signal;
const AGE_REQUIRED = () => new ApiError(422, 'age_confirmation_required', 'Confirm.');

type CapturedFlow = { ageConfirmed?: boolean; redeem: (body: typeof BODY, signal: AbortSignal) => Promise<unknown> };

/** Runs the sign-in flow the way the run module does: the server refuses the handoff for the missing confirmation. */
async function refuseForAge() {
  redeemAppleWebHandoff.mockRejectedValueOnce(AGE_REQUIRED());
  runAppleWeb.mockImplementationOnce(async (flow: CapturedFlow) => {
    try {
      return { kind: 'redeemed', value: await flow.redeem(BODY, signal()) };
    } catch (err) {
      return { kind: 'threw', err };
    }
  });
  return signIn.signInWithAppleOnWeb(signal(), false);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.useRealTimers();
  signIn.dropHeldAppleHandoff();
});

describe('a first Apple sign-in on Android without the age confirmation', () => {
  it('asks for it, and holds the handoff in memory', async () => {
    expect(await refuseForAge()).toEqual({ kind: 'ageConfirmationRequired' });
  });

  it('"I am 16 or older" sends the same handoff again with the confirmation, and does not open Apple\'s page', async () => {
    await refuseForAge();
    redeemAppleWebHandoff.mockResolvedValueOnce(USER);
    const result = await signIn.confirmAppleWebAge(signal());
    expect(redeemAppleWebHandoff).toHaveBeenLastCalledWith({ ...BODY, ageConfirmed: true });
    expect(runAppleWeb).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({ kind: 'signedIn' });
    expect(finishSignIn).toHaveBeenCalledWith(USER);
  });

  it('spends the held handoff once: a second confirm goes to Apple\'s page', async () => {
    await refuseForAge();
    redeemAppleWebHandoff.mockResolvedValueOnce(USER);
    await signIn.confirmAppleWebAge(signal());
    runAppleWeb.mockResolvedValueOnce({ kind: 'silent' });
    await signIn.confirmAppleWebAge(signal());
    expect(redeemAppleWebHandoff).toHaveBeenCalledTimes(2);
    expect(runAppleWeb).toHaveBeenCalledTimes(2);
  });

  it('falls back to a fresh Apple page, with the box confirmed, when the held handoff is refused', async () => {
    await refuseForAge();
    redeemAppleWebHandoff.mockRejectedValueOnce(new ApiError(422, 'apple_sign_in_expired', 'Took too long.'));
    runAppleWeb.mockResolvedValueOnce({ kind: 'silent' });
    const result = await signIn.confirmAppleWebAge(signal());
    expect(result).toEqual({ kind: 'cancelled' });
    expect(runAppleWeb).toHaveBeenLastCalledWith(expect.objectContaining({ ageConfirmed: true }), expect.anything());
  });

  it('falls back to a fresh page when the held handoff is older than 5 minutes, without sending it', async () => {
    // The held handoff's age counts on the monotonic clock: moving the date neither ages nor keeps it.
    vi.useFakeTimers({ now: new Date('2026-12-13T08:00:00Z') });
    await refuseForAge();
    vi.advanceTimersByTime(5 * 60 * 1000 + 1000);
    runAppleWeb.mockResolvedValueOnce({ kind: 'silent' });
    await signIn.confirmAppleWebAge(signal());
    expect(redeemAppleWebHandoff).toHaveBeenCalledTimes(1);
    expect(runAppleWeb).toHaveBeenCalledTimes(2);
  });

  it('Cancel drops the handoff, so a later confirm cannot use it', async () => {
    await refuseForAge();
    signIn.dropHeldAppleHandoff();
    runAppleWeb.mockResolvedValueOnce({ kind: 'silent' });
    await signIn.confirmAppleWebAge(signal());
    expect(redeemAppleWebHandoff).toHaveBeenCalledTimes(1);
  });

  it('a ticked box goes with the waiting record, so a return in a new process does not ask again', () => {
    runAppleWeb.mockResolvedValueOnce({ kind: 'silent' });
    void signIn.signInWithAppleOnWeb(signal(), true);
    expect(runAppleWeb).toHaveBeenCalledWith(expect.objectContaining({ ageConfirmed: true }), expect.anything());
  });
});

describe('the waiting record and the link back', () => {
  const RECORD = { state: BODY.state, codeVerifier: BODY.codeVerifier, mode: 'sign_in' as const, createdAt: 1_000 };
  const RETURNED = { kind: 'handoff' as const, handoff: BODY.handoff, state: BODY.state };

  it('keeps the ticked box through the keystore round trip, and only when ticked', () => {
    expect(parsePending(JSON.stringify({ ...RECORD, ageConfirmed: true }))).toEqual({ ...RECORD, ageConfirmed: true });
    expect(parsePending(JSON.stringify({ ...RECORD, ageConfirmed: 'yes' }))).toEqual(RECORD);
    expect(parsePending(JSON.stringify(RECORD))).toEqual(RECORD);
  });

  it('redeems with the confirmation when the record has it, and without when it does not', () => {
    expect(decideAppleReturn(RETURNED, { ...RECORD, ageConfirmed: true }, 2_000, 600_000)).toMatchObject({ action: 'redeem', body: { ...BODY, ageConfirmed: true } });
    expect(decideAppleReturn(RETURNED, RECORD, 2_000, 600_000)).toEqual({ action: 'redeem', body: BODY, mode: 'sign_in' });
  });
});
