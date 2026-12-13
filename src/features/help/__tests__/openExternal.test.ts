import { beforeEach, describe, expect, it, vi } from 'vitest';

/** Fix a problem, FAQ and Send feedback open the mail app or a web page; when the phone cannot, the 5b words say what to do. */

const linking = vi.hoisted(() => ({ openURL: vi.fn() }));
vi.mock('react-native', async () => ({ ...(await import('@/testing/reactNativeStub')), Linking: linking }));

const { Alert } = await import('@/testing/reactNativeStub');
const { openExternal } = await import('../openExternal');

beforeEach(() => vi.clearAllMocks());

describe('openExternal', () => {
  it('opens the link and says nothing when it works', async () => {
    linking.openURL.mockResolvedValueOnce(true);
    await openExternal('mailto:support@gradely.ph', 'mail');
    expect(linking.openURL).toHaveBeenCalledWith('mailto:support@gradely.ph');
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it('no mail app: "No email app on this phone. Write to support@gradely.ph from any email app."', async () => {
    linking.openURL.mockRejectedValueOnce(new Error('No Activity found'));
    await openExternal('mailto:support@gradely.ph', 'mail');
    expect(Alert.alert).toHaveBeenCalledWith('No email app on this phone', 'Write to support@gradely.ph from any email app.');
  });

  it('offline web link: "Could not open the website. Check your internet and try again."', async () => {
    linking.openURL.mockRejectedValueOnce(new Error('offline'));
    await openExternal('https://gradely.ph/reviewer/terms', 'web');
    expect(Alert.alert).toHaveBeenCalledWith('Could not open the website', 'Check your internet and try again.');
  });
});
