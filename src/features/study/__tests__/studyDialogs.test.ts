import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/EditorDialog', () => ({
  EditorDialog: Object.assign(() => null, { displayName: 'EditorDialog' }),
  Field: Object.assign(() => null, { displayName: 'Field' }),
}));
vi.mock('@/components/DateTimeField', () => ({ DateTimeField: Object.assign(() => null, { displayName: 'DateTimeField' }) }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, textsIn } = await import('@/testing/elementTree');
const { DailyGoalDialog } = await import('../components/DailyGoalDialog');
const { ExamDateDialog } = await import('../components/ExamDateDialog');
const { ReminderTimeDialog } = await import('../components/ReminderTimeDialog');
const { dayToDate, clockToDate } = await import('../formatStudyDay');

type Props = Record<string, unknown>;
const dialog = (tree: unknown) => allNamed(tree, 'EditorDialog')[0].props as Props;
const call = (props: Props, name: string, ...args: unknown[]) => (props[name] as (...values: unknown[]) => void)(...args);

afterEach(() => cleanupHooks());
beforeEach(() => vi.clearAllMocks());

describe('DailyGoalDialog', () => {
  const handlers = () => ({ onSave: vi.fn(), onClear: vi.fn(), onCancel: vi.fn() });

  it('starts empty with Save disabled and no Clear when nothing is saved', () => {
    const hook = renderHook(() => DailyGoalDialog({ visible: true, savedGoal: null, ...handlers() }));
    expect(dialog(hook.result)).toMatchObject({ saveDisabled: true, onDelete: undefined, dirty: false, title: 'Daily goal' });
  });

  it('shows the saved goal, offers Clear, and clears through it', () => {
    const props = handlers();
    const hook = renderHook(() => DailyGoalDialog({ visible: true, savedGoal: 20, ...props }));
    expect(allNamed(hook.result, 'Field')[0].props).toMatchObject({ value: '20', label: 'QUESTIONS A DAY', keyboardType: 'number-pad' });
    expect(dialog(hook.result).deleteLabel).toBe('Clear');
    call(dialog(hook.result), 'onDelete');
    expect(props.onClear).toHaveBeenCalledTimes(1);
  });

  it('keeps digits only, at most 3, and marks the dialog dirty so Back asks first', () => {
    const hook = renderHook(() => DailyGoalDialog({ visible: true, savedGoal: 20, ...handlers() }));
    call(allNamed(hook.result, 'Field')[0].props, 'onChangeText', '1a2b3c4');
    expect(allNamed(hook.result, 'Field')[0].props.value).toBe('123');
    expect(dialog(hook.result).dirty).toBe(true);
  });

  it.each(['0', '501', '999'])('shows the error on Save for %s and does not save (AC4.4)', (typed) => {
    const props = handlers();
    const hook = renderHook(() => DailyGoalDialog({ visible: true, savedGoal: null, ...props }));
    call(allNamed(hook.result, 'Field')[0].props, 'onChangeText', typed);
    call(dialog(hook.result), 'onSave');
    expect(props.onSave).not.toHaveBeenCalled();
    expect(dialog(hook.result).error).toBe('Enter a whole number from 1 to 500.');
  });

  it.each([['1', 1], ['20', 20], ['500', 500]])('saves %s as the number %i', (typed, expected) => {
    const props = handlers();
    const hook = renderHook(() => DailyGoalDialog({ visible: true, savedGoal: null, ...props }));
    call(allNamed(hook.result, 'Field')[0].props, 'onChangeText', typed);
    call(dialog(hook.result), 'onSave');
    expect(props.onSave).toHaveBeenCalledWith(expected);
  });

  it('clears the error as soon as the student types again', () => {
    const hook = renderHook(() => DailyGoalDialog({ visible: true, savedGoal: null, ...handlers() }));
    call(allNamed(hook.result, 'Field')[0].props, 'onChangeText', '0');
    call(dialog(hook.result), 'onSave');
    call(allNamed(hook.result, 'Field')[0].props, 'onChangeText', '5');
    expect(dialog(hook.result).error).toBeNull();
  });
});

describe('ExamDateDialog', () => {
  const TODAY = '2027-01-04';
  const handlers = () => ({ onSave: vi.fn(), onClear: vi.fn(), onCancel: vi.fn() });

  it('starts at today with a live line, no Clear, and Save always enabled when nothing is saved', () => {
    const hook = renderHook(() => ExamDateDialog({ visible: true, savedDay: null, today: TODAY, ...handlers() }));
    expect(dialog(hook.result).saveDisabled).toBeUndefined();
    expect(dialog(hook.result).onDelete).toBeUndefined();
    expect(textsIn(hook.result)).toContain('That is today');
    expect(allNamed(hook.result, 'DateTimeField')[0].props.mode).toBe('date');
  });

  it('starts at the saved date, counts days in the live line, and offers Clear', () => {
    const props = handlers();
    const hook = renderHook(() => ExamDateDialog({ visible: true, savedDay: '2027-02-15', today: TODAY, ...props }));
    expect(textsIn(hook.result)).toContain('42 days left');
    call(dialog(hook.result), 'onDelete');
    expect(props.onClear).toHaveBeenCalledTimes(1);
  });

  it('does not offer a passed date again: the field starts at today, but Clear still removes it', () => {
    const hook = renderHook(() => ExamDateDialog({ visible: true, savedDay: '2027-01-01', today: TODAY, ...handlers() }));
    expect(textsIn(hook.result)).toContain('That is today');
    expect(dialog(hook.result).onDelete).toBeDefined();
  });

  it('updates the live line when the date changes and is then dirty', () => {
    const props = handlers();
    const hook = renderHook(() => ExamDateDialog({ visible: true, savedDay: null, today: TODAY, ...props }));
    expect(dialog(hook.result).dirty).toBe(false);
    call(allNamed(hook.result, 'DateTimeField')[0].props, 'onChange', dayToDate('2027-01-05'));
    expect(textsIn(hook.result)).toContain('That is tomorrow');
    expect(dialog(hook.result).dirty).toBe(true);
    call(dialog(hook.result), 'onSave');
    expect(props.onSave).toHaveBeenCalledWith('2027-01-05');
  });

  it('saves today when the student accepts the pre-selected day', () => {
    const props = handlers();
    const hook = renderHook(() => ExamDateDialog({ visible: true, savedDay: null, today: TODAY, ...props }));
    call(dialog(hook.result), 'onSave');
    expect(props.onSave).toHaveBeenCalledWith(TODAY);
  });

  it('cannot pick a day before today', () => {
    const hook = renderHook(() => ExamDateDialog({ visible: true, savedDay: null, today: TODAY, ...handlers() }));
    expect(allNamed(hook.result, 'DateTimeField')[0].props.minimumDate).toEqual(dayToDate(TODAY));
  });
});

describe('ReminderTimeDialog', () => {
  it('starts at the saved time, has no Clear, and saves the picked hour and minute', () => {
    const onSave = vi.fn();
    const hook = renderHook(() => ReminderTimeDialog({ visible: true, hour: 19, minute: 0, onSave, onCancel: vi.fn() }));
    expect(dialog(hook.result).onDelete).toBeUndefined();
    expect(dialog(hook.result).dirty).toBe(false);
    call(allNamed(hook.result, 'DateTimeField')[0].props, 'onChange', clockToDate(6, 45));
    expect(dialog(hook.result).dirty).toBe(true);
    call(dialog(hook.result), 'onSave');
    expect(onSave).toHaveBeenCalledWith({ hour: 6, minute: 45 });
  });
});
