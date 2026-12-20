import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StudyToday } from '@/features/study/hooks/useStudyToday';
import { DEFAULT_STUDY_SETTINGS } from '@/features/study/studyFileParsing';

/**
 * QA for R-3 part 1 and D-4 (docs/specs/reviewer-redesign.md): Progress's TODAY. The Set rows show only for what is
 * not set, open the same dialogs Settings uses, save through `studySettingsActions`, and the card Progress builds
 * (the real `StudyGoalsCard`, called with the children Progress hands it) has a divider only between real rows.
 */

const screen = vi.hoisted(() => ({ study: null as unknown }));
const stand = (name: string) => ({ [name]: Object.assign(() => null, { displayName: name }) });

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/Bone', () => stand('Bone'));
vi.mock('@/components/Card', () => import('@/testing/componentStubs'));
vi.mock('@/components/Divider', () => import('@/testing/componentStubs'));
vi.mock('@/components/Eyebrow', () => import('@/testing/componentStubs'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/components/Note', () => import('@/testing/componentStubs'));
vi.mock('@/components/Row', () => import('@/testing/componentStubs'));
vi.mock('@/features/study/hooks/useStudyToday', () => ({ useStudyToday: () => screen.study }));
vi.mock('@/features/study/components/DailyGoalDialog', () => stand('DailyGoalDialog'));
vi.mock('@/features/study/components/ExamDateDialog', () => stand('ExamDateDialog'));
vi.mock('@/features/study/components/StudyCountdownRow', () => stand('StudyCountdownRow'));
vi.mock('@/features/study/components/StudyGoalProgress', () => stand('StudyGoalProgress'));
vi.mock('@/features/study/studySettingsActions', () => ({ saveDailyGoal: vi.fn(async () => undefined), saveExamDate: vi.fn(async () => undefined) }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, callComponent, collectElements, nameOf } = await import('@/testing/elementTree');
const { saveDailyGoal, saveExamDate } = await import('@/features/study/studySettingsActions');
const { ProgressTodaySection } = await import('../components/ProgressTodaySection');
const { StudyGoalsCard } = await import('@/features/study/components/StudyGoalsCard');

const study = (settings: Partial<StudyToday['settings']>, status: StudyToday['status'] = 'ready'): StudyToday => {
  const value: StudyToday = { status, settings: { ...DEFAULT_STUDY_SETTINGS, ...settings }, today: '2027-01-04', count: 0, streak: 0 };
  screen.study = value;
  return value;
};

type Element = { props: Record<string, unknown> };
const draw = () => renderHook(() => ProgressTodaySection());
const cardOf = (tree: unknown) => allNamed(tree, 'StudyGoalsCard')[0] as Element | undefined;
/** What the card puts on screen, in order, rendered the way React renders it from the props Progress hands it. */
const drawnCard = (tree: unknown) =>
  collectElements(callComponent(StudyGoalsCard, cardOf(tree)?.props))
    .map(nameOf)
    .filter((name) => ['Divider', 'SetStudyGoalRow', 'StudyCountdownRow', 'StudyGoalProgress', 'Note'].includes(name));
const setRowTitles = (tree: unknown) => allNamed(tree, 'SetStudyGoalRow').map((row) => row.props.title);
const dialog = (tree: unknown, name: 'DailyGoalDialog' | 'ExamDateDialog') => allNamed(tree, name)[0] as Element;

beforeEach(() => vi.clearAllMocks());
afterEach(() => cleanupHooks());

describe('TODAY on Progress', () => {
  it('holds its place with a card of bones while the study read is out, and never blocks the page', () => {
    study({}, 'loading');
    const tree = draw().result;
    expect(cardOf(tree)).toBeUndefined();
    expect(allNamed(tree, 'Bone')).toHaveLength(2);
    expect(allNamed(tree, 'ProgressEyebrow')[0].props.label).toBe('TODAY');
  });

  it('shows Set a daily goal and Set your exam date, with a divider between, when nothing is set', () => {
    study({});
    const tree = draw().result;
    expect(setRowTitles(tree)).toEqual(['Set a daily goal', 'Set your exam date']);
    expect(drawnCard(tree)).toEqual(['SetStudyGoalRow', 'Divider', 'SetStudyGoalRow']);
  });

  it('with a goal set shows the goal, then a divider, then only Set your exam date', () => {
    study({ dailyGoal: 20 });
    const tree = draw().result;
    expect(setRowTitles(tree)).toEqual(['Set your exam date']);
    expect(drawnCard(tree)).toEqual(['StudyGoalProgress', 'Divider', 'SetStudyGoalRow']);
  });

  it('with an exam date set shows the countdown, then a divider, then only Set a daily goal', () => {
    study({ examDate: '2027-03-01' });
    const tree = draw().result;
    expect(setRowTitles(tree)).toEqual(['Set a daily goal']);
    expect(drawnCard(tree)).toEqual(['StudyCountdownRow', 'Divider', 'SetStudyGoalRow']);
  });

  // Regression (QA T7, fixed 16 Dec): StudyGoalsCard tested `children` for truth, and Progress always hands it an array
  // ([false, false, false] here), so a divider hung under the status with nothing below it.
  it('with both set shows no Set row and no stray divider under the status', () => {
    study({ dailyGoal: 20, examDate: '2027-03-01' });
    const tree = draw().result;
    expect(setRowTitles(tree)).toEqual([]);
    expect(drawnCard(tree)).toEqual(['StudyCountdownRow', 'Divider', 'StudyGoalProgress']);
  });

  it('labels each Set row with its title, what it is for and what a tap does', () => {
    study({});
    expect(allNamed(draw().result, 'SetStudyGoalRow').map((row) => row.props.subtitle)).toEqual(['Questions to study each day', 'The day of your real exam. Home counts down.']);
    expect(allNamed(draw().result, 'SetStudyGoalRow').map((row) => row.props.hint)).toEqual(['Opens a box to set it', 'Opens a box to set it']);
  });
});

describe('setting a goal or date from TODAY (R-3 AC: save 20, Today shows it at once)', () => {
  it('Set a daily goal opens the daily goal dialog; saving 20 saves through the study action and closes it', () => {
    study({});
    const hook = draw();
    expect(dialog(hook.result, 'DailyGoalDialog').props.visible).toBe(false);
    (allNamed(hook.result, 'SetStudyGoalRow')[0].props.onPress as () => void)();
    hook.rerender();
    expect(dialog(hook.result, 'DailyGoalDialog').props.visible).toBe(true);
    expect(dialog(hook.result, 'ExamDateDialog').props.visible).toBe(false);
    (dialog(hook.result, 'DailyGoalDialog').props.onSave as (goal: number) => void)(20);
    hook.rerender();
    expect(saveDailyGoal).toHaveBeenCalledWith(20);
    expect(dialog(hook.result, 'DailyGoalDialog').props.visible).toBe(false);
  });

  it('Set your exam date opens the date dialog with today; saving a day saves it and closes', () => {
    study({});
    const hook = draw();
    (allNamed(hook.result, 'SetStudyGoalRow')[1].props.onPress as () => void)();
    hook.rerender();
    expect(dialog(hook.result, 'ExamDateDialog').props).toMatchObject({ visible: true, today: '2027-01-04', savedDay: null });
    (dialog(hook.result, 'ExamDateDialog').props.onSave as (day: string) => void)('2027-03-01');
    hook.rerender();
    expect(saveExamDate).toHaveBeenCalledWith('2027-03-01');
    expect(dialog(hook.result, 'ExamDateDialog').props.visible).toBe(false);
  });

  it('Cancel closes the dialog and saves nothing', () => {
    study({});
    const hook = draw();
    (allNamed(hook.result, 'SetStudyGoalRow')[0].props.onPress as () => void)();
    hook.rerender();
    (dialog(hook.result, 'DailyGoalDialog').props.onCancel as () => void)();
    hook.rerender();
    expect(dialog(hook.result, 'DailyGoalDialog').props.visible).toBe(false);
    expect(saveDailyGoal).not.toHaveBeenCalled();
  });

  it('the goal can be turned off from the same dialog (no locks)', () => {
    study({ dailyGoal: 20 });
    const hook = draw();
    expect(dialog(hook.result, 'DailyGoalDialog').props.savedGoal).toBe(20);
    (dialog(hook.result, 'DailyGoalDialog').props.onClear as () => void)();
    expect(saveDailyGoal).toHaveBeenCalledWith(null);
  });

  it('a passed exam date keeps its Edit and Clear note; Clear saves no date', () => {
    study({ examDate: '2026-12-01' });
    const hook = draw();
    const card = callComponent(StudyGoalsCard, cardOf(hook.result)?.props);
    const note = allNamed(card, 'Note')[0];
    const actions = note.props.actions as Array<{ label: string; onPress: () => void }>;
    expect(actions.map((action) => action.label)).toEqual(['Edit', 'Clear']);
    actions[1].onPress();
    expect(saveExamDate).toHaveBeenCalledWith(null);
    actions[0].onPress();
    hook.rerender();
    expect(dialog(hook.result, 'ExamDateDialog').props.visible).toBe(true);
  });
});
