import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Send feedback's optional screenshot (FINAL decision 5: base64, about 3 MB of picture). The phone refuses a picture
 * over the limit before anything is sent; reviewer-api allows 4,200,000 characters, the app stops at 4,000,000.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-image-picker', () => ({ launchImageLibraryAsync: vi.fn() }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { Alert } = await import('@/testing/reactNativeStub');
const ImagePicker = await import('expo-image-picker');
const { SCREENSHOT_MAX_BASE64 } = await import('../feedbackText');
const { useFeedbackScreenshot } = await import('../hooks/useFeedbackScreenshot');

const launch = vi.mocked(ImagePicker.launchImageLibraryAsync);
const picked = (base64: string | null | undefined, uri = 'file:///shot.jpg') =>
  ({ canceled: false, assets: [{ uri, base64, width: 1080, height: 2400 }] }) as unknown as Awaited<ReturnType<typeof ImagePicker.launchImageLibraryAsync>>;

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => cleanupHooks());

describe('the screenshot limit', () => {
  it('is 4,000,000 base64 characters, under the server cap of 4,200,000', () => {
    expect(SCREENSHOT_MAX_BASE64).toBe(4_000_000);
    expect(SCREENSHOT_MAX_BASE64).toBeLessThanOrEqual(4_200_000);
  });

  it('takes a picture exactly at the limit', async () => {
    launch.mockResolvedValueOnce(picked('A'.repeat(SCREENSHOT_MAX_BASE64)));
    const hook = renderHook(() => useFeedbackScreenshot());
    await hook.result.pick();
    expect(hook.result.screenshot?.base64).toHaveLength(SCREENSHOT_MAX_BASE64);
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it('refuses one character over, with the 5b words, and keeps no picture', async () => {
    launch.mockResolvedValueOnce(picked('A'.repeat(SCREENSHOT_MAX_BASE64 + 1)));
    const hook = renderHook(() => useFeedbackScreenshot());
    await hook.result.pick();
    expect(hook.result.screenshot).toBeNull();
    expect(Alert.alert).toHaveBeenCalledWith('That picture is too large', 'Choose a screenshot, not a camera photo.');
  });

  it('a too-large second pick leaves the first picture in place', async () => {
    launch.mockResolvedValueOnce(picked('c21hbGw=', 'file:///small.png')).mockResolvedValueOnce(picked('A'.repeat(SCREENSHOT_MAX_BASE64 + 10)));
    const hook = renderHook(() => useFeedbackScreenshot());
    await hook.result.pick();
    await hook.result.pick();
    expect(hook.result.screenshot).toEqual({ uri: 'file:///small.png', base64: 'c21hbGw=' });
  });
});

describe('picking and removing', () => {
  it('asks the library for one image, re-encoded smaller, with base64', async () => {
    launch.mockResolvedValueOnce(picked('aGVsbG8='));
    const hook = renderHook(() => useFeedbackScreenshot());
    await hook.result.pick();
    expect(launch).toHaveBeenCalledWith(expect.objectContaining({ mediaTypes: ['images'], base64: true }));
    expect(launch.mock.calls[0][0]?.quality).toBeLessThan(1);
    expect(hook.result.screenshot).toEqual({ uri: 'file:///shot.jpg', base64: 'aGVsbG8=' });
  });

  it('keeps nothing when the student cancels, or the picker gives no base64', async () => {
    launch.mockResolvedValueOnce({ canceled: true, assets: null } as never).mockResolvedValueOnce(picked(undefined));
    const hook = renderHook(() => useFeedbackScreenshot());
    await hook.result.pick();
    await hook.result.pick();
    expect(hook.result.screenshot).toBeNull();
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it('says so when the picker fails (permission refused, no library)', async () => {
    launch.mockRejectedValueOnce(new Error('E_NO_PERMISSIONS'));
    const hook = renderHook(() => useFeedbackScreenshot());
    await hook.result.pick();
    expect(hook.result.screenshot).toBeNull();
    expect(Alert.alert).toHaveBeenCalledWith('Could not add the screenshot', 'Try again, or send your message without it.');
  });

  it('Remove takes the picture off', async () => {
    launch.mockResolvedValueOnce(picked('aGVsbG8='));
    const hook = renderHook(() => useFeedbackScreenshot());
    await hook.result.pick();
    hook.result.remove();
    expect(hook.result.screenshot).toBeNull();
  });
});
