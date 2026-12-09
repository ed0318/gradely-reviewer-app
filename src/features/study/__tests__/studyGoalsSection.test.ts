import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_STUDY_SETTINGS } from '../studyFileParsing';
import type { StudySettings } from '../studyTypes';

/** Settings' "Study goals" group (AC4.1, AC4.8): its rows, values, the reminder time row, and the permission note. */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/Note', () => import('@/testing/componentStubs'));
vi.mock('@/features/account/components/settings/SettingsSection', () => import('@/testing/componentStubs'));
vi.mock('../components/StudyGoalDialogs', () => ({ StudyGoalDialogs: Object.assign(() => null, { displayName: 'StudyGoalDialogs' }) }));

const hooks = vi.hoisted(() => ({
  settings: null as unknown,
  reminder: null as unknown,
}));
vi.mock('../hooks/useStudySettings', () => ({ useStudySettings: () => hooks.settings }));
vi.mock('../hooks/useDailyStudyReminder', () => ({ useDailyStudyReminder: () => hooks.reminder }));
vi.mock('../studySettingsActions', () => ({
  saveExamDate: vi.fn(async () => undefined),
  saveDailyGoal: vi.fn(async () => undefined),
  saveStreakShown: vi.fn(async () => undefined),
}));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed } = await import('@/testing/elementTree');
const actions = await import('../studySettingsActions');
const { formatClock, formatShortDay } = await import('../formatStudyDay');
const { StudyGoalsSection } = await import('../components/StudyGoalsSection');

type Row = { label: string; value?: string; hint?: string; switch?: { isOn: boolean; onToggle: (isOn: boolean) => void }; onPress?: () => void };

const reminderHook = (overrides: Record<string, unknown> = {}) => ({
  isOn: false,
  isBlocked: false,
  toggle: vi.fn(),
  saveTime: vi.fn(),
  openPhoneSettings: vi.fn(),
  ...overrides,
});
const open = (settings: Partial<StudySettings> = {}, reminder: Record<string, unknown> = {}) => {
  hooks.settings = { status: 'ready', settings: { ...DEFAULT_STUDY_SETTINGS, ...settings }, today: '2027-01-04' };
  hooks.reminder = reminderHook(reminder);
  return renderHook(() => StudyGoalsSection());
};
const section = (tree: unknown) => allNamed(tree, 'SettingsSection')[0].props as { title: string; summary: string; rows: Row[] };
const row = (tree: unknown, label: string) => section(tree).rows.find((item) => item.label === label);
const dialogs = (tree: unknown) => allNamed(tree, 'StudyGoalDialogs')[0].props as Record<string, unknown>;

afterEach(() => cleanupHooks());
beforeEach(() => vi.clearAllMocks());

describe('the Study goals group with nothing set', () => {
  it('shows nothing while the settings are still being read', () => {
    hooks.settings = { status: 'loading', settings: DEFAULT_STUDY_SETTINGS, today: '2027-01-04' };
    hooks.reminder = reminderHook();
    expect(renderHook(() => StudyGoalsSection()).result).toBeNull();
  });

  it('reads Not set, with every value Off, the streak on, the reminder off and no time row', () => {
    const hook = open();
    expect(section(hook.result)).toMatchObject({ title: 'Study goals', summary: 'Not set' });
    expect(section(hook.result).rows.map((item) => item.label)).toEqual(['Exam date', 'Daily goal', 'Show streak', 'Daily reminder']);
    expect(row(hook.result, 'Exam date')?.value).toBe('Off');
    expect(row(hook.result, 'Daily goal')?.value).toBe('Off');
    expect(row(hook.result, 'Show streak')?.switch?.isOn).toBe(true);
    expect(row(hook.result, 'Daily reminder')?.switch?.isOn).toBe(false);
    expect(allNamed(hook.result, 'Note')).toHaveLength(0);
  });
});

describe('the Study goals group with values set', () => {
  it('shows the date, the goal and the summary', () => {
    const hook = open({ examDate: '2027-02-15', dailyGoal: 1 });
    expect(row(hook.result, 'Exam date')?.value).toBe(formatShortDay('2027-02-15'));
    expect(row(hook.result, 'Daily goal')?.value).toBe('1 question');
    expect(section(hook.result).summary).toBe('Exam in 42 days · Goal 1 a day');
  });

  it('shows the 500 goal and the passed-date summary, never clearing the date itself', () => {
    const hook = open({ examDate: '2027-01-01', dailyGoal: 500 });
    expect(row(hook.result, 'Daily goal')?.value).toBe('500 questions');
    expect(section(hook.result).summary).toBe('Exam date passed · Goal 500 a day');
    expect(actions.saveExamDate).not.toHaveBeenCalled();
  });

  it('shows the Reminder time row only while the reminder is on, at the saved time', () => {
    const hook = open({ reminder: { isOn: true, hour: 6, minute: 5, notificationId: 'n-1' } }, { isOn: true });
    expect(row(hook.result, 'Reminder time')?.value).toBe(formatClock(6, 5));
    const off = open({ reminder: { isOn: true, hour: 6, minute: 5, notificationId: 'n-1' } }, { isOn: false });
    expect(row(off.result, 'Reminder time')).toBeUndefined();
  });
});

describe('changing a value', () => {
  it('opens each dialog from its row, one at a time', () => {
    const hook = open({}, { isOn: true });
    expect(dialogs(hook.result).openDialog).toBeNull();
    row(hook.result, 'Exam date')?.onPress?.();
    expect(dialogs(hook.result).openDialog).toBe('examDate');
    row(hook.result, 'Daily goal')?.onPress?.();
    expect(dialogs(hook.result).openDialog).toBe('dailyGoal');
    row(hook.result, 'Reminder time')?.onPress?.();
    expect(dialogs(hook.result).openDialog).toBe('reminderTime');
    (dialogs(hook.result).onClose as () => void)();
    expect(dialogs(hook.result).openDialog).toBeNull();
  });

  it('saves and clears the exam date and the goal through the dialogs', () => {
    const hook = open({ examDate: '2027-02-15', dailyGoal: 20 });
    const props = dialogs(hook.result);
    (props.onSaveExamDate as (day: string | null) => void)(null);
    (props.onSaveDailyGoal as (goal: number | null) => void)(null);
    (props.onSaveDailyGoal as (goal: number | null) => void)(500);
    expect(actions.saveExamDate).toHaveBeenCalledWith(null);
    expect(actions.saveDailyGoal).toHaveBeenNthCalledWith(1, null);
    expect(actions.saveDailyGoal).toHaveBeenNthCalledWith(2, 500);
  });

  it('saves the streak switch, and hands the reminder switch and time to the reminder hook', () => {
    const hook = open({}, { isOn: true });
    row(hook.result, 'Show streak')?.switch?.onToggle(false);
    expect(actions.saveStreakShown).toHaveBeenCalledWith(false);
    row(hook.result, 'Daily reminder')?.switch?.onToggle(false);
    expect((hooks.reminder as { toggle: ReturnType<typeof vi.fn> }).toggle).toHaveBeenCalledWith(false);
    (dialogs(hook.result).onSaveReminderTime as (time: { hour: number; minute: number }) => void)({ hour: 21, minute: 30 });
    expect((hooks.reminder as { saveTime: ReturnType<typeof vi.fn> }).saveTime).toHaveBeenCalledWith({ hour: 21, minute: 30 });
  });
});

describe('notifications blocked (AC4.8)', () => {
  it('shows the warn note with Open settings under the group, and the switch off', () => {
    const hook = open({ reminder: { isOn: true, hour: 19, minute: 0, notificationId: null } }, { isOn: false, isBlocked: true });
    const note = allNamed(hook.result, 'Note')[0].props as { tone: string; text: string; actions: Array<{ label: string; onPress: () => void }> };
    expect(note.tone).toBe('warn');
    expect(note.text).toMatch(/Notifications are off for this app/);
    expect(note.actions.map((action) => action.label)).toEqual(['Open settings']);
    note.actions[0].onPress();
    expect((hooks.reminder as { openPhoneSettings: ReturnType<typeof vi.fn> }).openPhoneSettings).toHaveBeenCalledTimes(1);
    expect(row(hook.result, 'Daily reminder')?.switch?.isOn).toBe(false);
    expect(row(hook.result, 'Reminder time')).toBeUndefined();
  });
});
