import { readFileSync } from 'node:fs';
import { toManilaDay } from '../studyCalendar';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_STUDY_SETTINGS } from '../studyFileParsing';
import type { StudySettings } from '../studyTypes';

/**
 * Spec B3 (docs/specs/reviewer-query-layer.md): the study queries `['study', 'today']` and `['study', 'settings']`
 * read once on open, `today` reads on every return to the front of its screen and `settings` does not, a save
 * made here updates both in place with no read, and the app returning to the front reads each once.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('../studyFiles', () => ({ readStudySettings: vi.fn(), readStudyLog: vi.fn(), updateStudySettings: vi.fn() }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { emitAppState } = await import('@/testing/reactNativeStub');
const { readStudySettings, readStudyLog, updateStudySettings } = await import('../studyFiles');
const { invalidateQueries } = await import('@/lib/query');
const { announceStudyChanged, STUDY_SIGNAL_ROOTS } = await import('../studyChangeSignal');
const { useStudyToday } = await import('../hooks/useStudyToday');
const { useStudySettings } = await import('../hooks/useStudySettings');
const { saveDailyGoal, saveExamDate, saveStreakShown } = await import('../studySettingsActions');
const { applySavedStudySettings, STUDY_SETTINGS_KEY, STUDY_TODAY_KEY } = await import('../queries');

const readSettings = vi.mocked(readStudySettings);
const readLog = vi.mocked(readStudyLog);
const writeSettings = vi.mocked(updateStudySettings);
const SAVED: StudySettings = { ...DEFAULT_STUDY_SETTINGS, dailyGoal: 30 };

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  readSettings.mockResolvedValue(SAVED);
  readLog.mockResolvedValue({});
});
afterEach(() => cleanupHooks());

describe('keys', () => {
  it('are the spec keys, and the signal marks the study root', () => {
    expect(STUDY_TODAY_KEY).toEqual(['study', 'today']);
    expect(STUDY_SETTINGS_KEY).toEqual(['study', 'settings']);
    expect(STUDY_SIGNAL_ROOTS).toEqual(['study']);
  });
});

describe('useStudySettings reads', () => {
  it('reads once on open, and nothing on a plain return to the screen', async () => {
    const hook = renderHook(() => useStudySettings());
    await settle();
    expect(readSettings).toHaveBeenCalledTimes(1);
    hook.blur();
    hook.focus();
    await settle();
    expect(readSettings).toHaveBeenCalledTimes(1);
  });

  it('an announcement while the screen is behind reads nothing until it is in front, then once', async () => {
    const hook = renderHook(() => useStudySettings());
    await settle();
    hook.blur();
    announceStudyChanged();
    announceStudyChanged();
    await settle();
    expect(readSettings).toHaveBeenCalledTimes(1);
    hook.focus();
    await settle();
    expect(readSettings).toHaveBeenCalledTimes(2);
  });

  it('a read that fails gives the defaults and Try again is not needed', async () => {
    readSettings.mockRejectedValue(new Error('disk'));
    const hook = renderHook(() => useStudySettings());
    await settle();
    expect(hook.result).toMatchObject({ status: 'ready', settings: DEFAULT_STUDY_SETTINGS });
  });

  it('sets nothing when the screen closes while a read is out', async () => {
    const pending = deferred<StudySettings>();
    readSettings.mockReturnValue(pending.promise);
    const hook = renderHook(() => useStudySettings());
    hook.unmount();
    pending.resolve(SAVED);
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});

describe('useStudyToday reads', () => {
  it('reads once on open, and once on each return to the screen, because the numbers depend on the clock', async () => {
    const hook = renderHook(() => useStudyToday());
    await settle();
    expect(readSettings).toHaveBeenCalledTimes(1);
    hook.blur();
    hook.focus();
    await settle();
    expect(readSettings).toHaveBeenCalledTimes(2);
    hook.blur();
    hook.focus();
    await settle();
    expect(readSettings).toHaveBeenCalledTimes(3);
  });

  it('an announcement while Home is behind reads nothing until it is in front, and then once, not twice', async () => {
    const hook = renderHook(() => useStudyToday());
    await settle();
    hook.blur();
    announceStudyChanged();
    await settle();
    expect(readSettings).toHaveBeenCalledTimes(1);
    hook.focus();
    await settle();
    expect(readSettings).toHaveBeenCalledTimes(2);
  });
});

describe('the app returning to the front (G3)', () => {
  it('reads Home once, and does not read while the app is away', async () => {
    const hook = renderHook(() => useStudyToday());
    await settle();
    readSettings.mockClear();
    emitAppState('background');
    announceStudyChanged();
    await settle();
    expect(readSettings).not.toHaveBeenCalled();
    emitAppState('active');
    await settle();
    expect(readSettings).toHaveBeenCalledTimes(1);
    expect(hook.result.status).toBe('ready');
  });

  it('reads Settings once when it is in front', async () => {
    renderHook(() => useStudySettings());
    await settle();
    readSettings.mockClear();
    emitAppState('background');
    emitAppState('active');
    await settle();
    expect(readSettings).toHaveBeenCalledTimes(1);
  });

  it('with Home in front and Settings behind: Settings waits until it is in front, then reads once', async () => {
    renderHook(() => useStudyToday());
    const settings = renderHook(() => useStudySettings());
    await settle();
    settings.blur();
    readSettings.mockClear();
    emitAppState('background');
    emitAppState('active');
    await settle();
    const readsBeforeFocus = readSettings.mock.calls.length;
    expect(readsBeforeFocus).toBe(1);
    settings.focus();
    await settle();
    // Settings' own read is the one extra call on focus.
    expect(readSettings.mock.calls.length - readsBeforeFocus).toBe(1);
  });

  it('stays quiet on a second active event with no change in between', async () => {
    renderHook(() => useStudyToday());
    await settle();
    readSettings.mockClear();
    emitAppState('active');
    await settle();
    expect(readSettings).not.toHaveBeenCalled();
  });
});

describe('saves update in place (no read)', () => {
  it('a saved value goes into Settings and Home with no read, and Home keeps its count', async () => {
    readLog.mockResolvedValue({ [toManilaDay(Date.now())]: { examItems: 2, cards: 1 } });
    const today = renderHook(() => useStudyToday());
    const settings = renderHook(() => useStudySettings());
    await settle();
    readSettings.mockClear();
    readLog.mockClear();
    const next = { ...SAVED, dailyGoal: 55 };
    writeSettings.mockResolvedValue(next);
    await saveDailyGoal(55);
    expect(writeSettings).toHaveBeenCalledWith(expect.any(Function), { announce: false });
    expect(readSettings).not.toHaveBeenCalled();
    expect(readLog).not.toHaveBeenCalled();
    expect(settings.result.settings.dailyGoal).toBe(55);
    expect(today.result.settings.dailyGoal).toBe(55);
    expect(today.result.count).toBe(3);
  });

  it('the exam date and the streak switch save the same way', async () => {
    const settings = renderHook(() => useStudySettings());
    await settle();
    readSettings.mockClear();
    writeSettings.mockResolvedValueOnce({ ...SAVED, examDate: '2027-02-15' });
    await saveExamDate('2027-02-15');
    writeSettings.mockResolvedValueOnce({ ...SAVED, examDate: '2027-02-15', isStreakShown: false });
    await saveStreakShown(false);
    expect(readSettings).not.toHaveBeenCalled();
    expect(settings.result.settings).toMatchObject({ examDate: '2027-02-15', isStreakShown: false });
  });

  it('a failed write changes nothing on screen and reads nothing', async () => {
    const settings = renderHook(() => useStudySettings());
    await settle();
    readSettings.mockClear();
    writeSettings.mockRejectedValue(new Error('disk'));
    await saveDailyGoal(10);
    expect(readSettings).not.toHaveBeenCalled();
    expect(settings.result.settings).toEqual(SAVED);
  });

  it('a save made while a read is out is not lost: the screen reads once more', async () => {
    const hook = renderHook(() => useStudySettings());
    await settle();
    const held = deferred<StudySettings>();
    readSettings.mockReturnValueOnce(held.promise);
    invalidateQueries('study');
    readSettings.mockResolvedValue({ ...SAVED, dailyGoal: 77 });
    applySavedStudySettings({ ...SAVED, dailyGoal: 77 });
    held.resolve(SAVED);
    await settle();
    expect(hook.result.settings.dailyGoal).toBe(77);
  });

  it('a save before the first answer has nothing to update, so the screen reads again', async () => {
    const hook = renderHook(() => useStudySettings());
    readSettings.mockResolvedValue({ ...SAVED, dailyGoal: 12 });
    applySavedStudySettings({ ...SAVED, dailyGoal: 12 });
    await settle();
    expect(readSettings).toHaveBeenCalledTimes(2);
    expect(hook.result.settings.dailyGoal).toBe(12);
  });
});

describe('no api', () => {
  it('queries.ts imports no api module (Wave B reads the phone only)', () => {
    expect(readFileSync(new URL('../queries.ts', import.meta.url), 'utf8')).not.toMatch(/from '@\/api/);
  });
});
