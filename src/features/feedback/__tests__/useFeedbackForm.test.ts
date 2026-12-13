import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Settings → Send feedback (U-15): the form's states through a send. Sending needs the internet; whatever goes wrong
 * (offline, 422, 429, 503) the text stays on the screen so the student can send it again.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', async () => ({
  ...(await import('@/testing/reactNativeStub')),
  Platform: { OS: 'android', Version: 36, constants: { Release: '16', Brand: 'google', Model: 'Pixel 8' }, select: <T>(options: { android?: T; default?: T }) => options.android ?? options.default },
}));
vi.mock('expo-image-picker', () => ({ launchImageLibraryAsync: vi.fn() }));
vi.mock('@/features/account/hooks/useRequiredUpdate', () => ({ INSTALLED_APP_VERSION: '1.1' }));
vi.mock('@/features/help/openExternal', () => ({ openExternal: vi.fn(async () => undefined) }));
vi.mock('@/api/feedback', () => ({ sendFeedback: vi.fn() }));

const { renderHook, settle, cleanupHooks, deferred } = await import('@/testing/hookHarness');
const { Alert } = await import('@/testing/reactNativeStub');
const { sendFeedback } = await import('@/api/feedback');
const { openExternal } = await import('@/features/help/openExternal');
const { ApiError, OfflineError, RequestCancelledError } = await import('@/api/errors');
const { useFeedbackForm } = await import('../hooks/useFeedbackForm');

const send = vi.mocked(sendFeedback);
const DEVICE = { appVersion: '1.1', os: 'Android', osVersion: '16', model: 'Google Pixel 8' };

function draw(message = '  The timer froze on item 4  ') {
  const hook = renderHook(() => useFeedbackForm());
  hook.result.setMessage(message);
  return hook;
}

beforeEach(() => vi.clearAllMocks());
afterEach(() => cleanupHooks());

describe('Send feedback: who can send', () => {
  it('starts on "A problem" with an empty box and nothing sendable', () => {
    const hook = renderHook(() => useFeedbackForm());
    expect(hook.result).toMatchObject({ kind: 'problem', message: '', canSend: false, isSending: false, isOffline: false, reference: null });
  });

  it('keeps Send off under 3 characters once trimmed (whitespace and 2 letters), and on from 3', () => {
    const hook = renderHook(() => useFeedbackForm());
    for (const [text, expected] of [['', false], ['     ', false], ['ab', false], ['  ab  ', false], ['abc', true], ['  ñañ  ', true]] as const) {
      hook.result.setMessage(text);
      expect(hook.result.canSend).toBe(expected);
    }
  });

  it('does not call the server at all when the message is too short', async () => {
    const hook = draw(' a ');
    await hook.result.send();
    expect(send).not.toHaveBeenCalled();
  });
});

describe('Send feedback: a good send', () => {
  it('sends the kind, the trimmed message, no screenshot and the phone line, then shows the reference', async () => {
    send.mockResolvedValueOnce({ reference: 'RF-7K2Q9XAB' });
    const hook = draw();
    hook.result.setKind('idea');
    await hook.result.send();

    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0]).toMatchObject({ kind: 'idea', message: 'The timer froze on item 4', screenshot: undefined, device: DEVICE });
    expect(send.mock.calls[0][0].signal).toBeInstanceOf(AbortSignal);
    expect(hook.result).toMatchObject({ reference: 'RF-7K2Q9XAB', isSending: false, isOffline: false });
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it('keeps emoji and ñ as typed', async () => {
    send.mockResolvedValueOnce({ reference: 'RF-1' });
    const hook = draw('Salamat po, Señora! 🙏');
    await hook.result.send();
    expect(send.mock.calls[0][0].message).toBe('Salamat po, Señora! 🙏');
  });

  it('is busy and not sendable while the request is out, and a second tap sends nothing more', async () => {
    const answer = deferred<{ reference: string }>();
    send.mockReturnValueOnce(answer.promise);
    const hook = draw();
    const first = hook.result.send();
    expect(hook.result).toMatchObject({ isSending: true, canSend: false });

    await hook.result.send();
    expect(send).toHaveBeenCalledTimes(1);

    answer.resolve({ reference: 'RF-2' });
    await first;
    expect(hook.result).toMatchObject({ isSending: false, reference: 'RF-2' });
  });
});

describe('Send feedback: a send that fails keeps the text', () => {
  it('offline: shows the offline note, no alert, and the text is still in the box', async () => {
    send.mockRejectedValueOnce(new OfflineError('unreachable'));
    const hook = draw();
    await hook.result.send();

    expect(hook.result).toMatchObject({ isOffline: true, isSending: false, reference: null, message: '  The timer froze on item 4  ', canSend: true });
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it('offline: "write from your email app" opens a mail draft to support with the kind, the text and the phone line', async () => {
    send.mockRejectedValueOnce(new OfflineError('unreachable'));
    const hook = draw('Exam did not start');
    hook.result.setKind('question');
    await hook.result.send();
    hook.result.writeFromMailApp();

    expect(openExternal).toHaveBeenCalledTimes(1);
    const [url, kind] = vi.mocked(openExternal).mock.calls[0];
    expect(kind).toBe('mail');
    expect(url.startsWith('mailto:support@gradely.ph?')).toBe(true);
    const params = new URLSearchParams(url.split('?')[1]);
    expect(params.get('subject')).toBe('Gradely Reviewer feedback: a question');
    expect(params.get('body')).toBe('Exam did not start\n\n—\nGradely Reviewer 1.1 · Android 16 · Google Pixel 8');
  });

  it('back online: the next send goes through and the offline note goes away', async () => {
    send.mockRejectedValueOnce(new OfflineError('unreachable')).mockResolvedValueOnce({ reference: 'RF-3' });
    const hook = draw();
    await hook.result.send();
    expect(hook.result.isOffline).toBe(true);
    await hook.result.send();
    expect(hook.result).toMatchObject({ isOffline: false, reference: 'RF-3' });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('429: "Not sent yet" with the hourly-limit words, and the text stays', async () => {
    send.mockRejectedValueOnce(new ApiError(429, 'too_many_requests', 'Too many.', null, 1800));
    const hook = draw();
    await hook.result.send();

    expect(Alert.alert).toHaveBeenCalledWith('Not sent yet', 'You have sent several messages in the last hour. What you wrote is still here. Try again later.');
    expect(hook.result).toMatchObject({ message: '  The timer froze on item 4  ', isSending: false, reference: null, isOffline: false, canSend: true });
  });

  it("422: shows the server's own field message, and the text stays", async () => {
    send.mockRejectedValueOnce(new ApiError(422, 'validation_failed', 'Invalid.', { message: ['Write a few words first.'] }));
    const hook = draw();
    await hook.result.send();

    expect(Alert.alert).toHaveBeenCalledWith('Not sent yet', 'Write a few words first.');
    expect(hook.result.message).toBe('  The timer froze on item 4  ');
  });

  it('422 with no field message: the general "could not accept" words', async () => {
    send.mockRejectedValueOnce(new ApiError(422, 'validation_failed', 'Invalid.', null));
    const hook = draw();
    await hook.result.send();
    expect(Alert.alert).toHaveBeenCalledWith('Not sent yet', 'We could not accept that message. Check it and try again.');
  });

  it('503: "Our server is busy", the text stays and Send works again', async () => {
    send.mockRejectedValueOnce(new ApiError(503, 'service_unavailable', 'Down.')).mockResolvedValueOnce({ reference: 'RF-4' });
    const hook = draw();
    await hook.result.send();

    expect(Alert.alert).toHaveBeenCalledWith('Not sent yet', 'Our server is busy. What you wrote is still here. Try again in a moment.');
    expect(hook.result).toMatchObject({ message: '  The timer froze on item 4  ', canSend: true, isSending: false });

    await hook.result.send();
    expect(hook.result.reference).toBe('RF-4');
  });
});

describe('Send feedback: a 413 from the proxy', () => {
  it('says the picture is too large, and the text stays', async () => {
    send.mockRejectedValueOnce(new ApiError(413, 'server_error', 'Too large.'));
    const hook = draw();
    await hook.result.send();
    expect(Alert.alert).toHaveBeenCalledWith('That picture is too large', 'Choose a screenshot, not a camera photo. What you wrote is still here.');
    expect(hook.result).toMatchObject({ message: '  The timer froze on item 4  ', canSend: true, isSending: false });
  });
});

describe('Send feedback: leaving mid-send', () => {
  it('aborts the request on unmount and sets nothing afterwards', async () => {
    const answer = deferred<{ reference: string }>();
    send.mockReturnValueOnce(answer.promise);
    const hook = draw();
    const sending = hook.result.send();
    const signal = send.mock.calls[0][0].signal as AbortSignal;

    hook.unmount();
    expect(signal.aborted).toBe(true);

    answer.reject(new RequestCancelledError());
    await sending;
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
    expect(Alert.alert).not.toHaveBeenCalled();
  });
});
