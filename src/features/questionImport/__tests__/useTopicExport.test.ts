import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('../actions', () => ({ shareTopicQuestions: vi.fn() }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { Alert, AccessibilityInfo } = await import('@/testing/reactNativeStub');
const { shareTopicQuestions } = await import('../actions');
const { EXPORT_NOTICE } = await import('../exportMessages');
const { useTopicExport } = await import('../hooks/useTopicExport');
const { useRevealOnRead } = await import('../hooks/useRevealOnRead');

const share = vi.mocked(shareTopicQuestions);

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
});

describe('useTopicExport', () => {
  it('opens one share sheet on a double tap, busy until it is done (X10)', async () => {
    const shared = deferred<'shared'>();
    share.mockReturnValue(shared.promise);
    const hook = renderHook(() => useTopicExport('topic-1'));
    const exportTopic = hook.result.exportTopic;
    exportTopic();
    exportTopic();
    expect(share).toHaveBeenCalledTimes(1);
    expect(hook.result.isExporting).toBe(true);
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Making the file.');
    shared.resolve('shared');
    await settle();
    expect(hook.result.isExporting).toBe(false);
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it('can export again once the first has finished', async () => {
    share.mockResolvedValue('shared');
    const hook = renderHook(() => useTopicExport('topic-1'));
    hook.result.exportTopic();
    await settle();
    hook.result.exportTopic();
    expect(share).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['unavailable', EXPORT_NOTICE.title, EXPORT_NOTICE.unavailable],
    ['empty', EXPORT_NOTICE.title, EXPORT_NOTICE.empty],
    ['missing', EXPORT_NOTICE.missingTitle, EXPORT_NOTICE.missing],
  ] as const)('tells the person when the export comes back %s', async (result, title, message) => {
    share.mockResolvedValue(result);
    const hook = renderHook(() => useTopicExport('topic-1'));
    hook.result.exportTopic();
    await settle();
    expect(Alert.alert).toHaveBeenCalledWith(title, message);
  });

  it('says the file could not be made when the export throws, and is not stuck busy', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    share.mockRejectedValue(new Error('write failed'));
    const hook = renderHook(() => useTopicExport('topic-1'));
    hook.result.exportTopic();
    await settle();
    expect(Alert.alert).toHaveBeenCalledWith(EXPORT_NOTICE.title, EXPORT_NOTICE.failed);
    expect(hook.result.isExporting).toBe(false);
  });

  it('shows no alert and sets nothing after the topic screen has closed (X10)', async () => {
    const shared = deferred<'unavailable'>();
    share.mockReturnValue(shared.promise);
    const hook = renderHook(() => useTopicExport('topic-1'));
    hook.result.exportTopic();
    hook.unmount();
    shared.resolve('unavailable');
    await settle();
    expect(Alert.alert).not.toHaveBeenCalled();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});

describe('useRevealOnRead', () => {
  const layoutAt = (y: number) => ({ nativeEvent: { layout: { x: 0, y, width: 300, height: 120 } } }) as never;

  it('scrolls to the result once per read, even when the same rows are read again', () => {
    const hook = renderHook(() => useRevealOnRead());
    const scrollTo = vi.fn();
    hook.result.scrollRef.current = { scrollTo } as never;

    hook.result.reveal(layoutAt(900));
    expect(scrollTo).not.toHaveBeenCalled();

    hook.result.showResult();
    const firstKey = hook.result.reads;
    hook.result.reveal(layoutAt(900));
    hook.result.reveal(layoutAt(900));
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenCalledWith({ y: 892, animated: true });

    hook.result.showResult();
    expect(hook.result.reads).toBe(firstKey + 1);
    hook.result.reveal(layoutAt(4));
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 0, animated: true });
  });
});
