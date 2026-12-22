import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactElement } from 'react';

/**
 * QA (T4) for Settings → From Gradely → Question templates, wired through the real `useTemplateSubjects` and `useTemplateBrowse`
 * (only the account, the preferences store and the child components are stood in): AC4, AC5, AC6, AC10, AC11.
 */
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
const held = vi.hoisted(() => ({ level: 'high_school' as string | null, preferencesStatus: 'ready' as 'loading' | 'ready', savedBoard: 'let' }));
const spies = vi.hoisted(() => ({ session: { calls: 0 }, preferences: { calls: 0 } }));
vi.mock('@/state/AccountProvider', () => ({
  useSignedInSession: () => {
    spies.session.calls += 1;
    return { account: { educationLevel: held.level } };
  },
}));
vi.mock('@/features/preferences/hooks/usePreferences', () => ({
  usePreferences: () => {
    spies.preferences.calls += 1;
    return { status: held.preferencesStatus, preferences: { templateBoard: held.savedBoard, templateGrades: { elementary: null, high_school: null } } };
  },
}));
vi.mock('@/features/preferences/preferenceActions', () => ({ saveTemplateBoard: vi.fn(async () => undefined) }));
vi.mock('@/features/topics/hooks/useTopicSummary', () => ({ useTopicSummary: () => ({ state: { status: 'ready', topic: { title: 'Algebra' }, examCount: 0 }, retry: vi.fn() }) }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, nameOf } = await import('@/testing/elementTree');
const { saveTemplateBoard } = await import('@/features/preferences/preferenceActions');
const { findSubjectTemplates, listSubjectsWithTemplates } = await import('../templateCatalog');
const { TemplateDisclaimer } = await import('../components/TemplateDisclaimer');
const { default: BrowseSubjectsScreen } = await import('../../../../app/settings/templates/index');
const { default: BrowseQuestionsScreen } = await import('../../../../app/settings/templates/[subjectKey]');
const { default: ImportSubjectsScreen } = await import('../../../../app/topic/[id]/templates/index');

type Subject = { subjectKey: string; subject: string; setCount: number; questionCount: number };
type BrowseRow = { kind: 'set' | 'question'; key: string; templateId?: string; number?: number };
type ListProps = {
  data: BrowseRow[];
  renderItem: (info: { item: BrowseRow }) => ReactElement<Record<string, unknown>>;
  keyExtractor: (row: BrowseRow) => string;
  getItemType: (row: BrowseRow) => string;
  ListFooterComponent: unknown;
};

const draw = (screen: () => ReactElement) => renderHook(screen);
const eyebrowOf = (tree: unknown) => allNamed(tree, 'PushedScreenHeader')[0]?.props.eyebrow;
const listedSubjects = (tree: unknown) => (allNamed(tree, 'TemplateSubjectList')[0]?.props.subjects ?? null) as Subject[] | null;
const pickerOf = (tree: unknown) => allNamed(tree, 'TemplateBoardPicker')[0]?.props as { board: string; onChoose: (board: string) => void } | undefined;
const flashList = (tree: unknown) => allNamed(tree, 'FlashList')[0].props as unknown as ListProps;

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  held.level = 'high_school';
  held.preferencesStatus = 'ready';
  held.savedBoard = 'let';
  spies.session.calls = 0;
  spies.preferences.calls = 0;
  params.current = { id: 'topic-1' };
});

describe('the browse subjects screen, with the real subjects hook', () => {
  it('lists each school level\'s subjects that have sets, in catalogue order, under that level\'s name (AC4)', () => {
    for (const [level, eyebrow] of [['elementary', 'ELEMENTARY'], ['high_school', 'HIGH SCHOOL'], ['college', 'COLLEGE']] as const) {
      held.level = level;
      const { result } = draw(BrowseSubjectsScreen);
      expect(eyebrowOf(result)).toBe(eyebrow);
      const subjects = listedSubjects(result);
      expect(subjects).toEqual(listSubjectsWithTemplates(level, null, null));
      expect(subjects?.length).toBeGreaterThan(0);
      expect(subjects?.every((subject) => subject.setCount > 0 && subject.questionCount > 0)).toBe(true);
      expect(pickerOf(result)).toBeUndefined();
    }
  });

  it('shows only the spinner for Board exam until the preferences load, then the saved board, never an LET flash (AC4)', () => {
    held.level = 'board_exam';
    held.preferencesStatus = 'loading';
    held.savedBoard = 'cse';
    const screen = draw(BrowseSubjectsScreen);
    expect(allNamed(screen.result, 'ActivityIndicator')).toHaveLength(1);
    expect(pickerOf(screen.result)).toBeUndefined();
    expect(listedSubjects(screen.result)).toBeNull();
    held.preferencesStatus = 'ready';
    screen.rerender();
    expect(allNamed(screen.result, 'ActivityIndicator')).toHaveLength(0);
    expect(eyebrowOf(screen.result)).toBe('BOARD EXAM / LICENSURE');
    expect(pickerOf(screen.result)?.board).toBe('cse');
    expect(listedSubjects(screen.result)).toEqual(listSubjectsWithTemplates('board_exam', 'cse', null));
  });

  it('defaults Board exam to LET, and a board pick swaps the list at once and saves it as the import default (AC4)', () => {
    held.level = 'board_exam';
    const screen = draw(BrowseSubjectsScreen);
    expect(pickerOf(screen.result)?.board).toBe('let');
    expect(listedSubjects(screen.result)).toHaveLength(2);
    pickerOf(screen.result)?.onChoose('cpale');
    expect(pickerOf(screen.result)?.board).toBe('cpale');
    expect(listedSubjects(screen.result)).toEqual(listSubjectsWithTemplates('board_exam', 'cpale', null));
    expect(listedSubjects(screen.result)).toHaveLength(6);
    expect(saveTemplateBoard).toHaveBeenCalledWith('cpale');
  });

  it('shows the new level\'s subjects when the level changes while the screen is in the stack, with no restart (AC5)', () => {
    const screen = draw(BrowseSubjectsScreen);
    expect(listedSubjects(screen.result)).toEqual(listSubjectsWithTemplates('high_school', null, null));
    held.level = 'college';
    screen.rerender();
    expect(eyebrowOf(screen.result)).toBe('COLLEGE');
    expect(listedSubjects(screen.result)).toEqual(listSubjectsWithTemplates('college', null, null));
    held.level = 'board_exam';
    screen.rerender();
    expect(pickerOf(screen.result)?.board).toBe('let');
    expect(listedSubjects(screen.result)).toEqual(listSubjectsWithTemplates('board_exam', 'let', null));
    held.level = 'other';
    screen.rerender();
    expect(eyebrowOf(screen.result)).toBe('OTHER');
    expect(listedSubjects(screen.result)).toBeNull();
    expect(pickerOf(screen.result)).toBeUndefined();
    expect(allNamed(screen.result, 'EmptyState')[0].props.title).toBe('No templates for this level');
  });
});

describe('the browse questions screen, with the real browse hook (AC6, AC7)', () => {
  const subject = listSubjectsWithTemplates('high_school', null, null)[0];
  const { templates } = findSubjectTemplates(subject.subjectKey, null)!;

  it('opens a set from its row, lists its questions under it with unique keys and their own row type, then closes it', () => {
    params.current = { subjectKey: subject.subjectKey };
    const screen = draw(BrowseQuestionsScreen);
    const closed = flashList(screen.result);
    expect(closed.data).toHaveLength(templates.length);
    const setRow = closed.renderItem({ item: closed.data[0] });
    expect(nameOf(setRow)).toBe('TemplateBrowseSetRow');
    expect(setRow.props).toMatchObject({ templateId: templates[0].id, title: templates[0].title, questionCount: templates[0].items.length, isExpanded: false });

    (setRow.props.onToggle as (id: string) => void)(templates[0].id);
    const open = flashList(screen.result);
    expect(open.data).toHaveLength(templates.length + templates[0].items.length);
    expect(open.renderItem({ item: open.data[0] }).props.isExpanded).toBe(true);
    const firstQuestion = open.renderItem({ item: open.data[1] });
    expect(nameOf(firstQuestion)).toBe('TemplateBrowseQuestionRow');
    expect(firstQuestion.props).toMatchObject({ number: 1, text: templates[0].items[0].question, type: templates[0].items[0].type });
    expect(new Set(open.data.map(open.keyExtractor)).size).toBe(open.data.length);
    expect(open.getItemType(open.data[0])).toBe('set');
    expect(open.getItemType(open.data[1])).toBe('question');
    expect(open.ListFooterComponent).toBe(TemplateDisclaimer);

    (open.renderItem({ item: open.data[0] }).props.onToggle as (id: string) => void)(templates[0].id);
    expect(flashList(screen.result).data).toHaveLength(templates.length);
  });

  it('reads no preferences and no account: the content is bundled (AC10)', () => {
    params.current = { subjectKey: subject.subjectKey };
    draw(BrowseQuestionsScreen);
    expect(spies.preferences.calls).toBe(0);
    expect(spies.session.calls).toBe(0);
  });
});

describe('the import subjects screen after the board picker moved out (AC11)', () => {
  it('still hands the picker the saved board and swaps the list on a pick, under the topic eyebrow', () => {
    held.level = 'board_exam';
    held.savedBoard = 'nle';
    const screen = draw(ImportSubjectsScreen);
    expect(eyebrowOf(screen.result)).toBe('INTO ALGEBRA');
    expect(pickerOf(screen.result)?.board).toBe('nle');
    expect(listedSubjects(screen.result)).toHaveLength(5);
    pickerOf(screen.result)?.onChoose('cse');
    expect(listedSubjects(screen.result)).toEqual(listSubjectsWithTemplates('board_exam', 'cse', null));
    expect(saveTemplateBoard).toHaveBeenCalledWith('cse');
  });

  it('shows no picker for a school level', () => {
    const { result } = draw(ImportSubjectsScreen);
    expect(pickerOf(result)).toBeUndefined();
    expect(listedSubjects(result)).toEqual(listSubjectsWithTemplates('high_school', null, null));
  });
});

describe('the browse sources (AC10)', () => {
  const ROOT = fileURLToPath(new URL('../../../../', import.meta.url));
  const read = (file: string) => readFileSync(join(ROOT, file), 'utf8');
  const QUESTION_SCREEN_FILES = [
    'app/settings/templates/[subjectKey].tsx',
    'src/features/templates/hooks/useTemplateBrowse.ts',
    'src/features/templates/templateBrowseRows.ts',
    'src/features/templates/components/TemplateBrowseSetRow.tsx',
    'src/features/templates/components/TemplateBrowseQuestionRow.tsx',
    'src/features/templates/components/TemplateBrowseChoice.tsx',
  ];

  it('make no network call and open no database of their own', () => {
    for (const file of [...QUESTION_SCREEN_FILES, 'app/settings/templates/index.tsx', 'src/features/templates/components/TemplateBoardPicker.tsx', 'src/features/templates/templateBrowseWords.ts']) {
      expect(read(file), file).not.toMatch(/\bfetch\(|XMLHttpRequest|expo-sqlite|netinfo|axios/);
    }
  });

  it('keep the question screen off the preferences and the account (the only preferences read is the subjects screen\'s board)', () => {
    for (const file of QUESTION_SCREEN_FILES) {
      expect(read(file), file).not.toMatch(/usePreferences|preferenceActions|useTemplateSubjects|AccountProvider/);
    }
  });
});
