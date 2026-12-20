import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ImportedQuestion, ParsedQuestions } from '../questionSheet';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('../devicePickerPorts', () => ({ devicePickerPorts: {} }));
vi.mock('../pickQuestionFile', () => ({ pickQuestionFile: vi.fn() }));
vi.mock('../actions', () => ({ importQuestionsIntoTopic: vi.fn(), shareQuestionTemplate: vi.fn(), readHeldQuestions: vi.fn() }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { AccessibilityInfo } = await import('@/testing/reactNativeStub');
const { router } = await import('@/testing/expoRouterStub');
const { pickQuestionFile } = await import('../pickQuestionFile');
const { importQuestionsIntoTopic, shareQuestionTemplate, readHeldQuestions } = await import('../actions');
const { IMPORT_NOTICE } = await import('../importMessages');
const { useQuestionImport } = await import('../hooks/useQuestionImport');

const pick = vi.mocked(pickQuestionFile);
const importInto = vi.mocked(importQuestionsIntoTopic);
const shareTemplate = vi.mocked(shareQuestionTemplate);
const readHeld = vi.mocked(readHeldQuestions);

const QUESTION: ImportedQuestion = { type: 'identification', prompt: 'Capital of the Philippines?', points: 1, choices: [], answer: 'Manila', lines: 3 };
const parsedWith = (count: number): ParsedQuestions => ({ questions: Array.from({ length: count }, () => QUESTION), issues: [], directions: {} });
/** `count` different questions, so none is a repeat of another. */
const distinctParsedWith = (count: number): ParsedQuestions => ({ questions: Array.from({ length: count }, (_, index) => ({ ...QUESTION, prompt: `Item ${index + 1}` })), issues: [], directions: {} });

function mount() {
  const showResult = vi.fn();
  const hook = renderHook(() => useQuestionImport('topic-1', 'Araling Panlipunan · Niño', showResult));
  return { hook, showResult };
}

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  readHeld.mockResolvedValue(null);
});

describe('choosing a file', () => {
  it('shows "Reading the file" while the picker is open, then the preview, scrolled to and spoken', async () => {
    const answer = deferred<Awaited<ReturnType<typeof pickQuestionFile>>>();
    pick.mockReturnValue(answer.promise);
    const { hook, showResult } = mount();

    void hook.result.chooseFile();
    expect(hook.result.isReading).toBe(true);
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Reading the file.');

    answer.resolve({ kind: 'read', name: 'reviewer-template.xlsx', parsed: parsedWith(5) });
    await settle();
    expect(hook.result.isReading).toBe(false);
    expect(hook.result.parsed?.questions).toHaveLength(5);
    expect(hook.result.source).toBe('reviewer-template.xlsx');
    expect(showResult).toHaveBeenCalledTimes(1);
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenLastCalledWith('5 questions ready.');
  });

  it('opens the picker once on a double tap', async () => {
    const answer = deferred<Awaited<ReturnType<typeof pickQuestionFile>>>();
    pick.mockReturnValue(answer.promise);
    const { hook } = mount();
    const chooseFile = hook.result.chooseFile;
    void chooseFile();
    void chooseFile();
    expect(pick).toHaveBeenCalledTimes(1);
    answer.resolve({ kind: 'cancelled' });
    await settle();
  });

  it('changes nothing when the picker is cancelled', async () => {
    pick.mockResolvedValue({ kind: 'cancelled' });
    const { hook, showResult } = mount();
    await hook.result.chooseFile();
    expect(hook.result.parsed).toBeNull();
    expect(hook.result.notice).toBeNull();
    expect(showResult).not.toHaveBeenCalled();
  });

  it('shows a picker notice (file too large) in place of a preview', async () => {
    pick.mockResolvedValue({ kind: 'notice', message: IMPORT_NOTICE.tooLarge });
    const { hook, showResult } = mount();
    await hook.result.chooseFile();
    expect(hook.result.notice).toBe(IMPORT_NOTICE.tooLarge);
    expect(showResult).toHaveBeenCalled();
  });

  it('sets nothing when the screen closes while the file is being read (AC21)', async () => {
    const answer = deferred<Awaited<ReturnType<typeof pickQuestionFile>>>();
    pick.mockReturnValue(answer.promise);
    const { hook, showResult } = mount();
    void hook.result.chooseFile();
    hook.unmount();
    answer.resolve({ kind: 'read', name: 'big-742.xlsx', parsed: parsedWith(742) });
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
    expect(showResult).not.toHaveBeenCalled();
  });
});

describe('pasting rows', () => {
  it('asks for the rows first when the box is empty or only spaces', async () => {
    const { hook } = mount();
    hook.result.setPasted('   \n  ');
    await hook.result.readPasted();
    expect(hook.result.notice).toBe(IMPORT_NOTICE.pasteEmpty);
    expect(hook.result.parsed).toBeNull();
  });

  it('reads pasted rows into a preview labelled "Pasted rows", and scrolls to it each time', async () => {
    const { hook, showResult } = mount();
    hook.result.setPasted('type\tquestion\tanswer\nidentification\tCapital of the Philippines?\tManila');
    await hook.result.readPasted();
    expect(hook.result.source).toBe('Pasted rows');
    expect(hook.result.parsed?.questions).toHaveLength(1);
    await hook.result.readPasted();
    expect(showResult).toHaveBeenCalledTimes(2);
  });

  it('clears an earlier notice once rows are read', async () => {
    const { hook } = mount();
    await hook.result.readPasted();
    hook.result.setPasted('type\tquestion\tanswer\nidentification\tQ\tA');
    await hook.result.readPasted();
    expect(hook.result.notice).toBeNull();
  });
});

describe('the landing count', () => {
  it('takes the first 100 of a 742-question file into an empty topic (AC27)', async () => {
    readHeld.mockResolvedValue({ keys: new Set(), count: 0 });
    pick.mockResolvedValue({ kind: 'read', name: 'big-742.xlsx', parsed: distinctParsedWith(742) });
    const { hook } = mount();
    await hook.result.chooseFile();
    expect(hook.result.landingCount).toBe(100);
    expect(hook.result.roomLeft).toBe(100);
  });

  it('takes only what fits when the topic is part full, and none when it is full (AC27)', async () => {
    readHeld.mockResolvedValue({ keys: new Set(), count: 60 });
    pick.mockResolvedValue({ kind: 'read', name: 'f.xlsx', parsed: distinctParsedWith(70) });
    const { hook } = mount();
    await hook.result.chooseFile();
    expect(hook.result.landingCount).toBe(40);
    readHeld.mockResolvedValue({ keys: new Set(), count: 100 });
    await hook.result.chooseFile();
    expect(hook.result.landingCount).toBe(0);
    expect(hook.result.roomLeft).toBe(0);
    await hook.result.commit();
    expect(importInto).not.toHaveBeenCalled();
  });

  it('still caps at 100 when the topic could not be read', async () => {
    pick.mockResolvedValue({ kind: 'read', name: 'big.xlsx', parsed: distinctParsedWith(742) });
    const { hook } = mount();
    await hook.result.chooseFile();
    expect(hook.result.landingCount).toBe(100);
    expect(hook.result.roomLeft).toBeNull();
  });

  it('is 0 before anything is read', () => {
    expect(mount().hook.result.landingCount).toBe(0);
  });
});

describe('importing', () => {
  async function mountWithPreview(count = 5) {
    pick.mockResolvedValue({ kind: 'read', name: 'gradely-template.xlsx', parsed: parsedWith(count) });
    const mounted = mount();
    await mounted.hook.result.chooseFile();
    return mounted;
  }

  it('imports, says how many landed, and goes back to the topic', async () => {
    importInto.mockResolvedValue({ status: 'imported', count: 5 });
    const { hook } = await mountWithPreview();
    await hook.result.commit();
    expect(importInto).toHaveBeenCalledWith('topic-1', expect.objectContaining({ questions: expect.any(Array) }));
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenLastCalledWith('5 questions added to Araling Panlipunan · Niño.');
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('re-reads the topic and shows it full when it filled between the preview and the write, and stays on the screen (AC27)', async () => {
    readHeld.mockResolvedValue({ keys: new Set(), count: 0 });
    importInto.mockResolvedValue({ status: 'full' });
    pick.mockResolvedValue({ kind: 'read', name: 'f.xlsx', parsed: distinctParsedWith(30) });
    const { hook } = mount();
    await hook.result.chooseFile();
    expect(hook.result.landingCount).toBe(30);
    readHeld.mockResolvedValue({ keys: new Set(), count: 100 });
    await hook.result.commit();
    expect(hook.result.landingCount).toBe(0);
    expect(hook.result.roomLeft).toBe(0);
    expect(hook.result.isSaving).toBe(false);
    expect(router.back).not.toHaveBeenCalled();
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenLastCalledWith('This topic is full. It holds up to 100 questions.');
  });

  it('adds the questions once on a double tap on Import (AC15)', async () => {
    const write = deferred<{ status: 'imported'; count: number }>();
    importInto.mockReturnValue(write.promise);
    const { hook } = await mountWithPreview();
    const commit = hook.result.commit;
    void commit();
    void commit();
    expect(importInto).toHaveBeenCalledTimes(1);
    expect(hook.result.isSaving).toBe(true);
    write.resolve({ status: 'imported', count: 5 });
    await settle();
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('does nothing when the sheet held no questions', async () => {
    const { hook } = await mountWithPreview(0);
    await hook.result.commit();
    expect(importInto).not.toHaveBeenCalled();
  });

  it('shows "Topic not found" when the topic was deleted meanwhile, and stays on the screen (AC17)', async () => {
    importInto.mockResolvedValue({ status: 'missing' });
    const { hook } = await mountWithPreview();
    await hook.result.commit();
    expect(hook.result.isTopicGone).toBe(true);
    expect(router.back).not.toHaveBeenCalled();
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenLastCalledWith('Topic not found. It may have been deleted.');
  });

  it('shows the save-failed notice on a write error, and Import works again (AC16)', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    importInto.mockRejectedValueOnce(new Error('disk full')).mockResolvedValueOnce({ status: 'imported', count: 5 });
    const { hook, showResult } = await mountWithPreview();
    showResult.mockClear();
    await hook.result.commit();
    expect(hook.result.notice).toBe(IMPORT_NOTICE.saveFailed);
    expect(hook.result.isSaving).toBe(false);
    expect(showResult).toHaveBeenCalledTimes(1);
    await hook.result.commit();
    expect(importInto).toHaveBeenCalledTimes(2);
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('lets a started write finish but neither navigates nor sets state once the screen has closed (AC21)', async () => {
    const write = deferred<{ status: 'imported'; count: number }>();
    importInto.mockReturnValue(write.promise);
    const { hook } = await mountWithPreview();
    void hook.result.commit();
    hook.unmount();
    write.resolve({ status: 'imported', count: 5 });
    await settle();
    expect(router.back).not.toHaveBeenCalled();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});

describe('the template', () => {
  it('says the device cannot share files when sharing is unavailable', async () => {
    shareTemplate.mockResolvedValue('unavailable');
    const { hook } = mount();
    await hook.result.downloadTemplate();
    expect(hook.result.notice).toBe(IMPORT_NOTICE.templateUnavailable);
  });

  it('says the template could not be made when writing it fails', async () => {
    shareTemplate.mockRejectedValue(new Error('no space'));
    const { hook } = mount();
    await hook.result.downloadTemplate();
    expect(hook.result.notice).toBe(IMPORT_NOTICE.templateFailed);
  });

  it('says nothing once the share sheet opened', async () => {
    shareTemplate.mockResolvedValue('shared');
    const { hook, showResult } = mount();
    await hook.result.downloadTemplate();
    expect(hook.result.notice).toBeNull();
    expect(showResult).not.toHaveBeenCalled();
  });
});
