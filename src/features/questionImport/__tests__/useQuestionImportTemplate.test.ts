import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('../devicePickerPorts', () => ({ devicePickerPorts: {} }));
vi.mock('../pickQuestionFile', () => ({ pickQuestionFile: vi.fn() }));
vi.mock('../actions', () => ({ importQuestionsIntoTopic: vi.fn(), shareQuestionTemplate: vi.fn() }));

const { renderHook, settle, deferred } = await import('@/testing/hookHarness');
const { shareQuestionTemplate } = await import('../actions');
const { useQuestionImport } = await import('../hooks/useQuestionImport');

const shareTemplate = vi.mocked(shareQuestionTemplate);

beforeEach(() => {
  vi.clearAllMocks();
});

describe('Download template', () => {
  it('opens the share sheet once on a double tap, and again after it closes', async () => {
    const sheet = deferred<'shared'>();
    shareTemplate.mockReturnValue(sheet.promise);
    const hook = renderHook(() => useQuestionImport('topic-1', 'Topic', vi.fn()));
    const downloadTemplate = hook.result.downloadTemplate;

    void downloadTemplate();
    void downloadTemplate();
    expect(shareTemplate).toHaveBeenCalledTimes(1);

    sheet.resolve('shared');
    await settle();
    shareTemplate.mockResolvedValue('shared');
    await hook.result.downloadTemplate();
    expect(shareTemplate).toHaveBeenCalledTimes(2);
  });

  it('is usable again after the template failed', async () => {
    shareTemplate.mockRejectedValueOnce(new Error('no space')).mockResolvedValueOnce('shared');
    const hook = renderHook(() => useQuestionImport('topic-1', 'Topic', vi.fn()));
    await hook.result.downloadTemplate();
    await hook.result.downloadTemplate();
    expect(shareTemplate).toHaveBeenCalledTimes(2);
  });
});
