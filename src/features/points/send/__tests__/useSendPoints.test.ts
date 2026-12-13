import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SentTransfer, TransferPreview } from '@/api/pointTransfers';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));

const points = vi.hoisted(() => ({ value: { sendableUnits: 568 as number | null, applyServerBalance: (() => undefined) as (balance: number, sendable?: number) => void } }));
vi.mock('@/state/PointsProvider', () => ({ usePoints: () => points.value }));
vi.mock('@/api/pointTransfers', () => ({ previewTransfer: vi.fn(), sendPoints: vi.fn() }));
vi.mock('@/api/auth', () => ({ fetchMe: vi.fn() }));
vi.mock('@/lib/ids', () => ({ createId: vi.fn() }));
vi.mock('../../actions', () => ({ checkLowPoints: vi.fn(async () => undefined) }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { emitAppState, countAppStateListeners } = await import('@/testing/reactNativeStub');
const { ApiError, OfflineError, RequestCancelledError } = await import('@/api/errors');
const { previewTransfer, sendPoints } = await import('@/api/pointTransfers');
const { fetchMe } = await import('@/api/auth');
const { createId } = await import('@/lib/ids');
const { checkLowPoints } = await import('../../actions');
const { useSendPoints } = await import('../useSendPoints');

const preview = vi.mocked(previewTransfer);
const send = vi.mocked(sendPoints);
const readMe = vi.mocked(fetchMe);
const applyServerBalance = vi.fn();

const PREVIEW: TransferPreview = { recipient: { displayName: 'Ben C.', publicId: 'BenC4k9' }, points: 50, units: 200, balanceAfterUnits: 368, sendableAfterUnits: 368 };
const SENT: SentTransfer = { transferId: 't-1', recipient: PREVIEW.recipient, points: 50, units: 200, balanceUnits: 368, sendableUnits: 368, sentAt: '2026-12-07T05:00:00Z', isReplay: false };
const ME = { balanceUnits: 568, sendableUnits: 100 } as Awaited<ReturnType<typeof fetchMe>>;

function mount(sendableUnits: number | null = 568) {
  points.value = { sendableUnits, applyServerBalance };
  return renderHook(() => useSendPoints());
}

/** Fills the form with Ben and 50 points and reaches the confirm step. */
async function reachConfirm() {
  preview.mockResolvedValueOnce(PREVIEW);
  const hook = mount();
  hook.result.changeRecipientId(' BenC4k9 ');
  hook.result.changePointsText('50');
  await hook.result.check();
  expect(hook.result.state.step).toBe('confirm');
  return hook;
}

let keyCount = 0;
afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  keyCount = 0;
  vi.mocked(createId).mockImplementation(() => `key-${(keyCount += 1)}`);
});

describe('the form', () => {
  it('starts at 10 points, capped by what can be sent', () => {
    expect(mount(568).result.pointsText).toBe('10');
    expect(mount(4 * 3).result.pointsText).toBe('3');
  });

  it('keeps Continue off until the User ID and points are valid (AC16)', () => {
    const hook = mount();
    expect(hook.result.canContinue).toBe(false);
    hook.result.changeRecipientId('AnaR7x');
    expect(hook.result.canContinue).toBe(false);
    hook.result.changeRecipientId('BenC4k9');
    expect(hook.result.canContinue).toBe(true);
    for (const bad of ['0', '1.5', '', '50.0', '1e3', '0x32', '143']) {
      hook.result.changePointsText(bad);
      expect(hook.result.canContinue, bad).toBe(false);
    }
  });

  it('steps points between 1 and what can be sent (AC16)', () => {
    const hook = mount(4 * 3);
    hook.result.stepPoints(1);
    expect(hook.result.pointsText).toBe('3');
    for (let tap = 0; tap < 5; tap += 1) hook.result.stepPoints(-1);
    expect(hook.result.pointsText).toBe('1');
  });

  it('caps the stepper at 1,000 however much can be sent', () => {
    const hook = mount(4 * 5000);
    hook.result.changePointsText('1000');
    hook.result.stepPoints(1);
    expect(hook.result.pointsText).toBe('1000');
  });

  it('does not step, and keeps Continue off, while the amount is unknown', () => {
    readMe.mockReturnValue(new Promise(() => undefined));
    const hook = mount(null);
    hook.result.changeRecipientId('BenC4k9');
    hook.result.stepPoints(1);
    expect(hook.result.pointsText).toBe('10');
    expect(hook.result.isUnknownAmount).toBe(true);
    expect(hook.result.canContinue).toBe(false);
  });

  it('has nothing to send at 0.75 point (Ben, AC5)', () => {
    const hook = mount(3);
    expect(hook.result.hasNothingToSend).toBe(true);
    expect(hook.result.canContinue).toBe(false);
  });

  it('shows the User ID error on blur, but not for an empty box', () => {
    const hook = mount();
    hook.result.blurRecipientId();
    expect(hook.result.state.recipientIdError).toBeNull();
    hook.result.changeRecipientId('ana exam');
    hook.result.blurRecipientId();
    expect(hook.result.state.recipientIdError).toBe('invalid');
  });

  it('rejects an invalid form on Continue without a request', async () => {
    const hook = mount();
    hook.result.changeRecipientId('AnaR7x');
    await hook.result.check();
    expect(preview).not.toHaveBeenCalled();
    expect(hook.result.state.recipientIdError).toBe('invalid');
  });
});

describe('the check', () => {
  it('sends the User ID trimmed, with its case kept, and makes the key when confirm opens', async () => {
    const hook = await reachConfirm();
    expect(preview).toHaveBeenCalledWith(expect.objectContaining({ recipientPublicId: 'BenC4k9', points: 50 }));
    expect(hook.result.state.idempotencyKey).toBe('key-1');
  });

  it('checks once on a double tap on Continue', async () => {
    const answer = deferred<TransferPreview>();
    preview.mockReturnValue(answer.promise);
    const hook = mount();
    hook.result.changeRecipientId('BenC4k9');
    const check = hook.result.check;
    void check();
    void check();
    expect(preview).toHaveBeenCalledTimes(1);
    answer.resolve(PREVIEW);
    await settle();
  });

  it('keeps what was typed when the User ID has no account (AC17)', async () => {
    preview.mockRejectedValue(new ApiError(404, 'recipient_not_found', 'No account'));
    const hook = mount();
    hook.result.changeRecipientId('zzzzzzz');
    hook.result.changePointsText('25');
    await hook.result.check();
    expect(hook.result.state).toMatchObject({ step: 'form', recipientId: 'zzzzzzz', recipientIdError: 'not_found' });
    expect(hook.result.pointsText).toBe('25');
  });

  it('reads the balance again after "more than you can send", so the maximum is current (AC19)', async () => {
    preview.mockRejectedValue(new ApiError(422, 'insufficient_sendable_points', 'Too many'));
    readMe.mockResolvedValue(ME);
    const hook = mount();
    hook.result.changeRecipientId('BenC4k9');
    await hook.result.check();
    await settle();
    expect(hook.result.state.pointsError).toBe('over_sendable');
    expect(readMe).toHaveBeenCalledTimes(1);
    expect(applyServerBalance).toHaveBeenCalledWith(568, 100);
  });

  it('cancelling the check returns to the form and ignores the late answer', async () => {
    const answer = deferred<TransferPreview>();
    preview.mockReturnValue(answer.promise);
    const hook = mount();
    hook.result.changeRecipientId('BenC4k9');
    void hook.result.check();
    expect(hook.result.backAction).toBe('cancel_check');
    hook.result.cancelCheck();
    expect(hook.result.state.step).toBe('form');
    answer.resolve(PREVIEW);
    await settle();
    expect(hook.result.state.step).toBe('form');
    expect(hook.result.state.idempotencyKey).toBeNull();
  });

  it('shows the offline note and sends nothing when offline on Continue', async () => {
    preview.mockRejectedValue(new OfflineError('unreachable'));
    const hook = mount();
    hook.result.changeRecipientId('BenC4k9');
    await hook.result.check();
    expect(hook.result.state).toMatchObject({ step: 'form', banner: 'offline' });
    expect(send).not.toHaveBeenCalled();
  });

  it('stops Continue once sending is switched off', async () => {
    preview.mockRejectedValueOnce(new ApiError(403, 'sending_disabled', 'Off'));
    const hook = mount();
    hook.result.changeRecipientId('BenC4k9');
    await hook.result.check();
    expect(hook.result.canContinue).toBe(false);
    await hook.result.check();
    expect(preview).toHaveBeenCalledTimes(1);
  });
});

describe('the send', () => {
  it('sends once on a double tap, applies the server balance and rechecks the alert (AC21, AC29)', async () => {
    const hook = await reachConfirm();
    const answer = deferred<SentTransfer>();
    send.mockReturnValue(answer.promise);
    const sendNow = hook.result.send;
    void sendNow();
    void sendNow();
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ idempotencyKey: 'key-1', recipientPublicId: 'BenC4k9', points: 50 }));
    answer.resolve(SENT);
    await settle();
    expect(hook.result.state.step).toBe('done');
    expect(applyServerBalance).toHaveBeenCalledWith(368, 368);
    expect(checkLowPoints).toHaveBeenCalledWith(368);
  });

  it('after an unclear answer hides Change and retries with the same key (AC22)', async () => {
    const hook = await reachConfirm();
    send.mockRejectedValueOnce(new OfflineError('timeout')).mockResolvedValueOnce(SENT);
    await hook.result.send();
    expect(hook.result.state).toMatchObject({ step: 'confirm', confirmProblem: 'unclear' });
    expect(hook.result.canChange).toBe(false);
    await hook.result.send();
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls.map(([request]) => request.idempotencyKey)).toEqual(['key-1', 'key-1']);
    expect(hook.result.state.step).toBe('done');
  });

  it('treats a dropped connection during Send as unclear, never as "nothing sent" (AC22)', async () => {
    const hook = await reachConfirm();
    send.mockRejectedValue(new OfflineError('unreachable'));
    await hook.result.send();
    expect(hook.result.state.confirmProblem).toBe('unclear');
    expect(hook.result.backAction).toBe('leave');
  });

  it('goes back to the form on a definite refusal, dropping the key (AC22)', async () => {
    const hook = await reachConfirm();
    send.mockRejectedValue(new ApiError(429, 'send_limit_reached', 'Limit'));
    await hook.result.send();
    expect(hook.result.state).toMatchObject({ step: 'form', banner: 'limit', idempotencyKey: null });
  });

  it('makes a new key after Change and a new Continue (AC24)', async () => {
    const hook = await reachConfirm();
    hook.result.change();
    expect(hook.result.state.step).toBe('form');
    expect(hook.result.state.recipientId).toBe(' BenC4k9 ');
    preview.mockResolvedValueOnce(PREVIEW);
    await hook.result.check();
    expect(hook.result.state.idempotencyKey).toBe('key-2');
  });

  it('sets nothing when the screen closes mid-send, and aborts the request', async () => {
    const hook = await reachConfirm();
    let signal: AbortSignal | undefined;
    send.mockImplementation(({ signal: given }) => {
      signal = given;
      return new Promise((_resolve, reject) => given?.addEventListener('abort', () => reject(new RequestCancelledError())));
    });
    void hook.result.send();
    hook.unmount();
    await settle();
    expect(signal?.aborted).toBe(true);
    expect(hook.setsAfterUnmount).toBe(0);
    expect(applyServerBalance).not.toHaveBeenCalled();
  });
});

describe('reading what can be sent when the phone has no number', () => {
  it('asks on open and again when the app comes back online in front', async () => {
    readMe.mockRejectedValueOnce(new OfflineError('unreachable')).mockResolvedValueOnce(ME);
    const hook = mount(null);
    await settle();
    expect(hook.result.sendableStatus).toBe('offline');
    emitAppState('active');
    await settle();
    expect(readMe).toHaveBeenCalledTimes(2);
    expect(applyServerBalance).toHaveBeenCalledWith(568, 100);
  });

  it('asks nothing when a number is already held, and removes its listener on close', () => {
    const before = countAppStateListeners();
    const hook = mount(568);
    expect(readMe).not.toHaveBeenCalled();
    expect(hook.result.sendableStatus).toBe('ready');
    hook.unmount();
    expect(countAppStateListeners()).toBe(before);
  });
});
