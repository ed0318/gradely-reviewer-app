import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactElement } from 'react';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/theme/press', () => import('@/testing/themeStub'));
const params = vi.hoisted(() => ({ current: {} as Record<string, string> }));
vi.mock('expo-router', async () => ({ ...(await import('@/testing/expoRouterStub')), useLocalSearchParams: () => params.current }));
vi.mock('@/components/BackBar', () => import('@/testing/componentStubs'));
vi.mock('@/components/EmptyState', () => import('@/testing/componentStubs'));
vi.mock('@/components/EmptyStateWithAction', () => import('@/testing/componentStubs'));
vi.mock('@/components/PushedScreenHeader', () => import('@/testing/componentStubs'));
vi.mock('@/components/Screen', () => import('@/testing/componentStubs'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@shopify/flash-list', () => ({ FlashList: Object.assign(() => null, { displayName: 'FlashList' }) }));
vi.mock('@/features/templates/components/TemplateBoardPicker', () => ({ TemplateBoardPicker: Object.assign(() => null, { displayName: 'TemplateBoardPicker' }) }));
vi.mock('@/features/templates/components/TemplateGradePicker', () => ({ TemplateGradePicker: Object.assign(() => null, { displayName: 'TemplateGradePicker' }) }));
vi.mock('@/features/templates/components/TemplateSubjectList', () => ({ TemplateSubjectList: Object.assign(() => null, { displayName: 'TemplateSubjectList' }) }));
const held = vi.hoisted(() => ({ state: { status: 'ready' } as Record<string, unknown>, level: 'high_school' as string | null }));
vi.mock('@/features/templates/hooks/useTemplateSubjects', () => ({ useTemplateSubjects: () => ({ state: held.state, board: 'let', chooseBoard: vi.fn(), chooseGrade: vi.fn() }) }));
vi.mock('@/state/AccountProvider', () => ({ useSignedInSession: () => ({ account: { educationLevel: held.level } }) }));

const { router } = await import('expo-router');
const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, textsIn } = await import('@/testing/elementTree');
const { listSubjectsWithTemplates } = await import('../templateCatalog');
const { default: SubjectsScreen } = await import('../../../../app/settings/templates/index');
const { default: QuestionsScreen } = await import('../../../../app/settings/templates/[subjectKey]');

const subject = listSubjectsWithTemplates('high_school', null, null)[0];
const draw = (screen: () => ReactElement) => renderHook(screen).result;
const header = (tree: unknown) => allNamed(tree, 'PushedScreenHeader')[0].props as { backLabel: string; eyebrow: string; title: string };

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  held.level = 'high_school';
  held.state = { status: 'ready', level: 'high_school', board: null, subjects: [subject], grades: [], grade: null };
});

describe('the subjects screen', () => {
  it('shows the level name over the title, the how-to line and the list, with no board picker', () => {
    const tree = draw(SubjectsScreen);
    expect(header(tree)).toEqual({ backLabel: 'Settings', eyebrow: 'HIGH SCHOOL', title: 'Question templates' });
    expect(textsIn(tree)).toContain('Practice questions written by Gradely. To add some, open a topic and tap Import from templates.');
    expect(allNamed(tree, 'TemplateSubjectList')).toHaveLength(1);
    expect(allNamed(tree, 'TemplateBoardPicker')).toHaveLength(0);
  });

  it('shows the grade picker only when the hook offers grades, and opens a subject with the applied grade in the route', () => {
    held.state = { status: 'ready', level: 'high_school', board: null, subjects: [subject], grades: [7, 8], grade: 8 };
    const tree = draw(SubjectsScreen);
    expect(allNamed(tree, 'TemplateGradePicker')[0].props).toMatchObject({ grades: [7, 8], grade: 8 });
    (allNamed(tree, 'TemplateSubjectList')[0].props.onOpen as (key: string) => void)(subject.subjectKey);
    expect(router.push).toHaveBeenCalledWith({ pathname: '/settings/templates/[subjectKey]', params: { subjectKey: subject.subjectKey, grade: '8' } });
    expect(allNamed(draw(SubjectsScreen), 'TemplateGradePicker')).toHaveLength(1);
    held.state = { status: 'ready', level: 'high_school', board: null, subjects: [subject], grades: [], grade: null };
    expect(allNamed(draw(SubjectsScreen), 'TemplateGradePicker')).toHaveLength(0);
  });

  it('shows the board picker only for Board exam', () => {
    held.level = 'board_exam';
    held.state = { status: 'ready', level: 'board_exam', board: 'let', subjects: [], grades: [], grade: null };
    expect(allNamed(draw(SubjectsScreen), 'TemplateBoardPicker')).toHaveLength(1);
  });

  it('waits with a spinner while Board exam preferences load', () => {
    held.state = { status: 'loading' };
    const tree = draw(SubjectsScreen);
    expect(allNamed(tree, 'ActivityIndicator')).toHaveLength(1);
    expect(allNamed(tree, 'TemplateSubjectList')).toHaveLength(0);
  });

  it('says so with no level (eyebrow FROM GRADELY) and for Other, with no list and no picker', () => {
    held.level = null;
    held.state = { status: 'no_level' };
    const none = draw(SubjectsScreen);
    expect(header(none).eyebrow).toBe('FROM GRADELY');
    expect(allNamed(none, 'EmptyState')[0].props.title).toBe('Pick your level first');
    held.level = 'other';
    held.state = { status: 'other' };
    const other = draw(SubjectsScreen);
    expect(header(other).eyebrow).toBe('OTHER');
    expect(allNamed(other, 'EmptyState')[0].props.title).toBe('No templates for this level');
    for (const tree of [none, other]) {
      expect(allNamed(tree, 'TemplateSubjectList')).toHaveLength(0);
      expect(allNamed(tree, 'TemplateBoardPicker')).toHaveLength(0);
    }
  });

  it('opens a subject once', () => {
    const list = allNamed(draw(SubjectsScreen), 'TemplateSubjectList')[0];
    const open = list.props.onOpen as (key: string) => void;
    open(subject.subjectKey);
    open(subject.subjectKey);
    expect(router.push).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith({ pathname: '/settings/templates/[subjectKey]', params: { subjectKey: subject.subjectKey } });
  });
});

describe('the questions screen', () => {
  it('shows Subject not found with a Back bar for an unknown key', () => {
    params.current = { subjectKey: 'nope' };
    const tree = draw(QuestionsScreen);
    expect(allNamed(tree, 'BackBar')[0].props.label).toBe('Templates');
    expect(allNamed(tree, 'EmptyState')[0].props.title).toBe('Subject not found');
    expect(allNamed(tree, 'FlashList')).toHaveLength(0);
  });

  it('is read only: the subject name as title, the line and the disclaimer, nothing to tick or import', () => {
    params.current = { subjectKey: subject.subjectKey };
    const tree = draw(QuestionsScreen);
    expect(header(tree)).toEqual({ backLabel: 'Templates', eyebrow: 'HIGH SCHOOL', title: subject.subject });
    const list = allNamed(tree, 'FlashList')[0].props as { ListHeaderComponent: () => ReactElement; ListFooterComponent: unknown; data: Array<{ kind: string }> };
    expect(textsIn(list.ListHeaderComponent())).toEqual(['Read only. To add these, open a topic and tap Import from templates.']);
    expect(list.ListFooterComponent).toBeTruthy();
    expect(list.data.every((row) => row.kind === 'set')).toBe(true);
    const roles = [...allNamed(tree, 'Pressable'), ...allNamed(tree, 'Button')].map((element) => element.props.accessibilityRole);
    expect(roles).not.toContain('checkbox');
    expect(allNamed(tree, 'Button')).toHaveLength(0);
  });

  it('lists the sets of the route grade under a note that shows all grades by dropping the param', () => {
    params.current = { subjectKey: 'hs-mathematics', grade: '8' };
    const tree = draw(QuestionsScreen);
    const list = allNamed(tree, 'FlashList')[0].props as { ListHeaderComponent: () => ReactElement; data: Array<{ kind: string; gradesText: string }> };
    const note = allNamed(list.ListHeaderComponent(), 'TemplateGradeNote')[0];
    expect(note.props.grade).toBe(8);
    (note.props.onShowAll as () => void)();
    expect(router.setParams).toHaveBeenCalledWith({ grade: undefined });
    expect(list.data.length).toBeGreaterThan(0);
  });

  it('shows no note for a missing or unknown grade', () => {
    for (const grade of [undefined, '99']) {
      params.current = grade ? { subjectKey: 'hs-mathematics', grade } : { subjectKey: 'hs-mathematics' };
      const list = allNamed(draw(QuestionsScreen), 'FlashList')[0].props as { ListHeaderComponent: () => ReactElement };
      expect(allNamed(list.ListHeaderComponent(), 'TemplateGradeNote')).toHaveLength(0);
    }
  });

  it('shows the empty state with Show all grades for a grade the subject has no sets in', () => {
    params.current = { subjectKey: 'hs-mathematics', grade: '12' };
    const tree = draw(QuestionsScreen);
    expect(allNamed(tree, 'FlashList')).toHaveLength(0);
    expect(header(tree).title).toBe('Mathematics');
    const empty = allNamed(tree, 'EmptyStateWithAction')[0].props;
    expect(empty).toMatchObject({ title: 'No sets for Grade 12', subtitle: 'Other grades have sets for this subject.', actionLabel: 'Show all grades' });
    (empty.onAction as () => void)();
    expect(router.setParams).toHaveBeenCalledWith({ grade: undefined });
  });
});
