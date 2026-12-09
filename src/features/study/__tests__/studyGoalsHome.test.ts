import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_STUDY_SETTINGS } from '../studyFileParsing';
import type { StudyToday } from '../hooks/useStudyToday';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/Card', () => import('@/testing/componentStubs'));
vi.mock('@/components/Divider', () => import('@/testing/componentStubs'));
vi.mock('@/components/Eyebrow', () => import('@/testing/componentStubs'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/components/Note', () => import('@/testing/componentStubs'));
vi.mock('@/components/ProgressBar', () => import('@/testing/componentStubs'));
vi.mock('../components/ExamDateDialog', () => ({ ExamDateDialog: Object.assign(() => null, { displayName: 'ExamDateDialog' }) }));
vi.mock('../studySettingsActions', () => ({ saveExamDate: vi.fn(async () => undefined) }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, byLabel, textsIn } = await import('@/testing/elementTree');
const { saveExamDate } = await import('../studySettingsActions');
const { StudyGoalsHome } = await import('../components/StudyGoalsHome');
const { StudyGoalProgress } = await import('../components/StudyGoalProgress');

const study = (settings: Partial<StudyToday['settings']>, numbers: Partial<StudyToday> = {}): StudyToday => ({
  status: 'ready',
  settings: { ...DEFAULT_STUDY_SETTINGS, ...settings },
  today: '2027-01-04',
  count: 0,
  streak: 0,
  ...numbers,
});
const press = (element: { props: Record<string, unknown> } | undefined) => (element?.props.onPress as () => void)();

afterEach(() => cleanupHooks());
beforeEach(() => vi.clearAllMocks());

describe('Home study block', () => {
  it('renders nothing, so no space, with no date and no goal (AC4.3, D9)', () => {
    const hook = renderHook(() => StudyGoalsHome({ study: study({}, { count: 9, streak: 4 }) }));
    expect(hook.result).toBeNull();
  });

  it('draws the STUDY GOALS eyebrow and one card once a date is set', () => {
    const hook = renderHook(() => StudyGoalsHome({ study: study({ examDate: '2027-02-15' }) }));
    expect(allNamed(hook.result, 'Eyebrow')[0].props.label).toBe('STUDY GOALS');
    expect(allNamed(hook.result, 'StudyGoalsCard')).toHaveLength(1);
  });

  it('a passed date offers Edit and Clear, and Clear removes the date at once, without asking', () => {
    const hook = renderHook(() => StudyGoalsHome({ study: study({ examDate: '2027-01-01' }) }));
    const card = allNamed(hook.result, 'StudyGoalsCard')[0].props;
    expect((card.view as { exam: { kind: string } }).exam.kind).toBe('passed');
    (card.onClearDate as () => void)();
    expect(saveExamDate).toHaveBeenCalledWith(null);
  });

  it('Edit opens the exam date dialog, and Save there saves and closes it', () => {
    const hook = renderHook(() => StudyGoalsHome({ study: study({ examDate: '2027-01-01' }) }));
    expect(allNamed(hook.result, 'ExamDateDialog')[0].props.visible).toBe(false);
    (allNamed(hook.result, 'StudyGoalsCard')[0].props.onEditDate as () => void)();
    const open = allNamed(hook.result, 'ExamDateDialog')[0].props;
    expect(open.visible).toBe(true);
    (open.onSave as (day: string) => void)('2027-05-01');
    expect(saveExamDate).toHaveBeenCalledWith('2027-05-01');
    expect(allNamed(hook.result, 'ExamDateDialog')[0].props.visible).toBe(false);
  });
});

describe('the goal row', () => {
  const goal = { count: 12, goal: 20, isMet: false, progress: 0.6, streak: 5 as number | null, carryOverText: null as string | null };

  it('shows the count, the streak, and hides the bar from screen readers', () => {
    const tree = StudyGoalProgress({ view: goal });
    expect(textsIn(tree).join('|')).toContain('12');
    expect(textsIn(tree).join('|')).toContain('-day streak');
    const bar = allNamed(tree, 'View').find((view) => view.props.accessibilityElementsHidden === true);
    expect(bar?.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(allNamed(tree, 'ProgressBar')[0].props.progress).toBe(0.6);
  });

  it('says Goal met in words with a check, not by color alone', () => {
    const tree = StudyGoalProgress({ view: { ...goal, isMet: true, progress: 1 } });
    expect(textsIn(tree)).toContain('Goal met');
    expect(allNamed(tree, 'Icon').some((icon) => icon.props.name === 'check')).toBe(true);
  });

  it('shows no Goal met below the goal, and no streak when there is none', () => {
    const tree = StudyGoalProgress({ view: { ...goal, streak: null } });
    expect(textsIn(tree)).not.toContain('Goal met');
    expect(textsIn(tree).join('|')).not.toContain('-day streak');
  });

  it('adds the carry-over line', () => {
    const tree = StudyGoalProgress({ view: { ...goal, count: 0, carryOverText: 'Study today to keep it going' } });
    expect(textsIn(tree)).toContain('Study today to keep it going');
  });
});

describe('the card as a screen reader meets it', () => {
  it('is one labelled element, and the passed note keeps separate labelled Edit and Clear', async () => {
    const { StudyGoalsCard } = await import('../components/StudyGoalsCard');
    const { buildStudyCardView } = await import('../studyCardView');
    const view = buildStudyCardView(
      { settings: { examDate: '2027-01-01', dailyGoal: 10, isStreakShown: true }, today: '2027-01-04', count: 2, streak: 0 },
      { short: (day) => day, long: (day) => day },
    );
    const tree = StudyGoalsCard({ view: view!, onEditDate: vi.fn(), onClearDate: vi.fn() });
    expect(byLabel(tree, 'Study goals. 2 of 10 questions today.')?.props.accessible).toBe(true);
    const actions = allNamed(tree, 'Note')[0].props.actions as Array<{ label: string; accessibilityLabel: string; onPress: () => void }>;
    expect(actions.map((action) => action.accessibilityLabel)).toEqual(['Edit exam date', 'Clear exam date']);
    press({ props: { onPress: actions[1].onPress } });
  });
});
