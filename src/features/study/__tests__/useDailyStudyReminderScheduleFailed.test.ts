import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_REMINDER } from '../studyFileParsing';

const permissionState = vi.hoisted(() => ({
  permission: { isGranted: true, canAsk: false } as { isGranted: boolean; canAsk: boolean } | null,
  ask: vi.fn(),
  openPhoneSettings: vi.fn(),
}));

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('@/features/exams/hooks/useReminderPermission', () => ({ useReminderPermission: () => permissionState }));
vi.mock('../studyReminderActions', () => ({ turnOnStudyReminder: vi.fn(async () => true), turnOffStudyReminder: vi.fn(async () => undefined), moveStudyReminder: vi.fn(async () => undefined) }));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { turnOnStudyReminder } = await import('../studyReminderActions');
const { useDailyStudyReminder } = await import('../hooks/useDailyStudyReminder');

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => cleanupHooks());

describe('the daily reminder when the phone will not take it', () => {
  it('says so, and leaves the switch off, when scheduling fails with permission granted', async () => {
    vi.mocked(turnOnStudyReminder).mockResolvedValueOnce(false);
    const hook = renderHook(() => useDailyStudyReminder(DEFAULT_REMINDER));
    expect(hook.result.isScheduleFailed).toBe(false);
    hook.result.toggle(true);
    await settle();
    hook.rerender();
    expect(hook.result.isScheduleFailed).toBe(true);
    expect(hook.result.isOn).toBe(false);
  });

  it('clears the note when the next try works', async () => {
    vi.mocked(turnOnStudyReminder).mockResolvedValueOnce(false);
    const hook = renderHook(() => useDailyStudyReminder(DEFAULT_REMINDER));
    hook.result.toggle(true);
    await settle();
    hook.rerender();
    hook.result.toggle(true);
    await settle();
    hook.rerender();
    expect(hook.result.isScheduleFailed).toBe(false);
  });
});
