import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_STUDY_SETTINGS } from '../studyFileParsing';
import type { StudySettings } from '../studyTypes';
import { manilaEpoch } from '@/lib/manilaDay';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('../studyFiles', () => ({ readStudySettings: vi.fn(), readStudyLog: vi.fn() }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { emitAppState, countAppStateListeners } = await import('@/testing/reactNativeStub');
const { readStudySettings, readStudyLog } = await import('../studyFiles');
const { announceStudyChanged } = await import('../studyChangeSignal');
const { useStudyToday } = await import('../hooks/useStudyToday');

const readSettings = vi.mocked(readStudySettings);
const readLog = vi.mocked(readStudyLog);
const GOAL: StudySettings = { ...DEFAULT_STUDY_SETTINGS, examDate: '2027-02-15', dailyGoal: 20 };

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(manilaEpoch(2027, 1, 4, 10, 0)));
  readSettings.mockResolvedValue(GOAL);
  readLog.mockResolvedValue({ '2027-01-04': { examItems: 8, cards: 4 }, '2027-01-03': { examItems: 5, cards: 0 }, '2027-01-02': { examItems: 0, cards: 2 } });
});
afterEach(() => {
  cleanupHooks();
  vi.useRealTimers();
});

describe('useStudyToday', () => {
  it('is loading until the first read, so Home waits for it', async () => {
    const hook = renderHook(() => useStudyToday());
    expect(hook.result.status).toBe('loading');
    await settle();
    expect(hook.result.status).toBe('ready');
  });

  it('reads today count (exam items plus cards), the streak and the settings', async () => {
    const hook = renderHook(() => useStudyToday());
    await settle();
    expect(hook.result).toMatchObject({ today: '2027-01-04', count: 12, streak: 3, settings: GOAL });
  });

  it('is ready with the defaults (no card) when a read fails', async () => {
    readLog.mockRejectedValue(new Error('disk'));
    const hook = renderHook(() => useStudyToday());
    await settle();
    expect(hook.result.status).toBe('ready');
    expect(hook.result.settings).toEqual(DEFAULT_STUDY_SETTINGS);
    expect(hook.result.count).toBe(0);
  });

  it('reads again when study data is saved, in place, with no loading state', async () => {
    const hook = renderHook(() => useStudyToday());
    await settle();
    readSettings.mockResolvedValue({ ...GOAL, dailyGoal: 50 });
    announceStudyChanged();
    expect(hook.result.status).toBe('ready');
    await settle();
    expect(hook.result.settings.dailyGoal).toBe(50);
  });

  it('moves to the next day when Home regains focus after midnight (AC4.7)', async () => {
    const hook = renderHook(() => useStudyToday());
    await settle();
    expect(hook.result.today).toBe('2027-01-04');
    hook.blur();
    vi.setSystemTime(new Date(manilaEpoch(2027, 1, 5, 0, 5)));
    hook.focus();
    await settle();
    expect(hook.result.today).toBe('2027-01-05');
    // Nothing counted yet today; yesterday's streak is carried.
    expect(hook.result.count).toBe(0);
    expect(hook.result.streak).toBe(3);
  });

  it('reads again when the app returns to the front after midnight (AC4.7)', async () => {
    const hook = renderHook(() => useStudyToday());
    await settle();
    emitAppState('background');
    vi.setSystemTime(new Date(manilaEpoch(2027, 1, 5, 7, 0)));
    emitAppState('active');
    await settle();
    expect(hook.result.today).toBe('2027-01-05');
  });

  it('does not read while the app is in the background', async () => {
    const hook = renderHook(() => useStudyToday());
    await settle();
    readSettings.mockClear();
    emitAppState('background');
    announceStudyChanged();
    await settle();
    expect(readSettings).not.toHaveBeenCalled();
    expect(hook.result.status).toBe('ready');
  });

  it('sets nothing after unmount and leaves no listener behind', async () => {
    const before = countAppStateListeners();
    const pending = deferred<StudySettings>();
    readSettings.mockReturnValue(pending.promise);
    const hook = renderHook(() => useStudyToday());
    hook.unmount();
    pending.resolve(GOAL);
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
    expect(countAppStateListeners()).toBe(before);
  });

  it('ignores a slow read that was replaced by a newer one', async () => {
    const slow = deferred<StudySettings>();
    readSettings.mockReturnValueOnce(slow.promise);
    const hook = renderHook(() => useStudyToday());
    readSettings.mockResolvedValue({ ...GOAL, dailyGoal: 99 });
    announceStudyChanged();
    await settle();
    slow.resolve({ ...GOAL, dailyGoal: 1 });
    await settle();
    expect(hook.result.settings.dailyGoal).toBe(99);
  });
});
