import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { NotificationPermission } from '@/notifications/notificationPermission';
import { DEFAULT_REMINDER } from '../studyFileParsing';

const permissionState = vi.hoisted(() => ({
  permission: null as NotificationPermission | null,
  ask: vi.fn(),
  openPhoneSettings: vi.fn(),
}));

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('@/features/exams/hooks/useReminderPermission', () => ({ useReminderPermission: () => permissionState }));
vi.mock('../studyReminderActions', () => ({ turnOnStudyReminder: vi.fn(async () => true), turnOffStudyReminder: vi.fn(async () => undefined), moveStudyReminder: vi.fn(async () => undefined) }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { turnOnStudyReminder, turnOffStudyReminder, moveStudyReminder } = await import('../studyReminderActions');
const { useDailyStudyReminder } = await import('../hooks/useDailyStudyReminder');

const GRANTED: NotificationPermission = { isGranted: true, canAsk: false };
const NOT_ASKED: NotificationPermission = { isGranted: false, canAsk: true };
const BLOCKED: NotificationPermission = { isGranted: false, canAsk: false };
const ON = { ...DEFAULT_REMINDER, isOn: true, notificationId: 'note-1' };

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  permissionState.permission = GRANTED;
  permissionState.ask.mockResolvedValue(GRANTED);
});
afterEach(() => cleanupHooks());

describe('turning the daily reminder on', () => {
  it('with permission already granted, schedules without asking again', async () => {
    const hook = renderHook(() => useDailyStudyReminder(DEFAULT_REMINDER));
    hook.result.toggle(true);
    await settle();
    expect(permissionState.ask).not.toHaveBeenCalled();
    expect(turnOnStudyReminder).toHaveBeenCalledTimes(1);
  });

  it('asks the phone at that moment when it has not been asked, then schedules', async () => {
    permissionState.permission = NOT_ASKED;
    const hook = renderHook(() => useDailyStudyReminder(DEFAULT_REMINDER));
    hook.result.toggle(true);
    await settle();
    expect(permissionState.ask).toHaveBeenCalledTimes(1);
    expect(turnOnStudyReminder).toHaveBeenCalledTimes(1);
  });

  it('on a denial schedules nothing, leaves the switch off and shows the note', async () => {
    permissionState.permission = NOT_ASKED;
    permissionState.ask.mockImplementation(async () => {
      permissionState.permission = BLOCKED;
      return BLOCKED;
    });
    const hook = renderHook(() => useDailyStudyReminder(DEFAULT_REMINDER));
    expect(hook.result.isBlocked).toBe(false);
    hook.result.toggle(true);
    await settle();
    hook.rerender();
    expect(turnOnStudyReminder).not.toHaveBeenCalled();
    expect(hook.result.isOn).toBe(false);
    expect(hook.result.isBlocked).toBe(true);
  });

  it('shows no note when notifications are blocked but the student never tried to turn it on', () => {
    permissionState.permission = BLOCKED;
    const hook = renderHook(() => useDailyStudyReminder(DEFAULT_REMINDER));
    expect(hook.result.isBlocked).toBe(false);
  });

  it('ignores a second tap while the first is still working', async () => {
    permissionState.permission = NOT_ASKED;
    const answer = deferred<NotificationPermission>();
    permissionState.ask.mockReturnValue(answer.promise);
    const hook = renderHook(() => useDailyStudyReminder(DEFAULT_REMINDER));
    hook.result.toggle(true);
    hook.result.toggle(true);
    answer.resolve(GRANTED);
    await settle();
    expect(permissionState.ask).toHaveBeenCalledTimes(1);
    expect(turnOnStudyReminder).toHaveBeenCalledTimes(1);
  });

  it('sets nothing after unmount when the prompt is answered late', async () => {
    permissionState.permission = NOT_ASKED;
    const answer = deferred<NotificationPermission>();
    permissionState.ask.mockReturnValue(answer.promise);
    const hook = renderHook(() => useDailyStudyReminder(DEFAULT_REMINDER));
    hook.result.toggle(true);
    hook.unmount();
    answer.resolve(BLOCKED);
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});

describe('the switch as the student sees it', () => {
  it('shows on when saved on and the phone allows it', () => {
    expect(renderHook(() => useDailyStudyReminder(ON)).result.isOn).toBe(true);
  });

  it('shows off, with the note, when permission was taken away while it was on', () => {
    permissionState.permission = BLOCKED;
    const hook = renderHook(() => useDailyStudyReminder(ON));
    expect(hook.result.isOn).toBe(false);
    expect(hook.result.isBlocked).toBe(true);
  });

  it('shows the saved state while the permission is still being read', () => {
    permissionState.permission = null;
    expect(renderHook(() => useDailyStudyReminder(ON)).result.isOn).toBe(true);
  });

  it('turning it off cancels without asking the phone for anything', async () => {
    const hook = renderHook(() => useDailyStudyReminder(ON));
    hook.result.toggle(false);
    await settle();
    expect(turnOffStudyReminder).toHaveBeenCalledTimes(1);
    expect(permissionState.ask).not.toHaveBeenCalled();
  });

  it('hands a new time to the reminder, which reschedules', async () => {
    const hook = renderHook(() => useDailyStudyReminder(ON));
    hook.result.saveTime({ hour: 6, minute: 45 });
    await settle();
    expect(moveStudyReminder).toHaveBeenCalledWith({ hour: 6, minute: 45 });
  });
});
