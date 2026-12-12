import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_STUDY_SETTINGS } from '../studyFileParsing';
import type { StudySettings } from '../studyTypes';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('../studyFiles', () => ({ readStudySettings: vi.fn() }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { readStudySettings } = await import('../studyFiles');
const { announceStudyChanged } = await import('../studyChangeSignal');
const { useStudySettings } = await import('../hooks/useStudySettings');

const read = vi.mocked(readStudySettings);
const SAVED: StudySettings = { ...DEFAULT_STUDY_SETTINGS, dailyGoal: 30 };

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  read.mockResolvedValue(SAVED);
});
afterEach(() => cleanupHooks());

describe('useStudySettings', () => {
  it('is loading, then the saved settings with today', async () => {
    const hook = renderHook(() => useStudySettings());
    expect(hook.result.status).toBe('loading');
    await settle();
    expect(hook.result.status).toBe('ready');
    expect(hook.result.settings).toEqual(SAVED);
    expect(hook.result.today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('gives the defaults, not a blank group, when the read fails', async () => {
    read.mockRejectedValue(new Error('disk'));
    const hook = renderHook(() => useStudySettings());
    await settle();
    expect(hook.result.status).toBe('ready');
    expect(hook.result.settings).toEqual(DEFAULT_STUDY_SETTINGS);
  });

  it('follows a save made elsewhere (Home Edit and Clear) through the change signal', async () => {
    const hook = renderHook(() => useStudySettings());
    await settle();
    read.mockResolvedValue({ ...SAVED, examDate: '2027-03-01' });
    announceStudyChanged();
    await settle();
    expect(hook.result.settings.examDate).toBe('2027-03-01');
  });

  it('sets nothing when the screen closes while a read is out', async () => {
    const pending = deferred<StudySettings>();
    read.mockReturnValue(pending.promise);
    const hook = renderHook(() => useStudySettings());
    hook.unmount();
    pending.resolve(SAVED);
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});
