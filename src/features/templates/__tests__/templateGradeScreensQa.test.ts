import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactElement } from 'react';
import { readFakeFile, resetFakeFileSystem, writeFakeFile } from '../../backup/__tests__/fakeFileSystem';
import type { SchoolGrade } from '../templateTypes';

/**
 * QA (T5, per-grade templates): the grade from a tap to the file and back, through the real screens, hooks, query layer, preferences queue
 * and file code (only the account, the router and the child components are stood in): AC1, AC6, AC10, AC11, AC12, AC13.
 * A mounted query is not kept once its screen closes, so closing every screen and drawing again reads the file, as an app restart does.
 */
vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/theme/press', () => import('@/testing/themeStub'));
const params = vi.hoisted(() => ({ current: {} as Record<string, string | string[] | undefined> }));
vi.mock('expo-router', async () => ({ ...(await import('@/testing/expoRouterStub')), useLocalSearchParams: () => params.current }));
for (const component of ['BackBar', 'Button', 'Card', 'Divider', 'EmptyState', 'EmptyStateWithAction', 'Icon', 'PushedScreenHeader', 'Row', 'Screen', 'Segmented']) {
  vi.doMock(`@/components/${component}`, () => import('@/testing/componentStubs'));
}
vi.mock('@shopify/flash-list', () => ({ FlashList: Object.assign(() => null, { displayName: 'FlashList' }) }));
vi.mock('expo-file-system', () => import('../../backup/__tests__/fakeFileSystem'));
const openDatabaseAsync = vi.hoisted(() => vi.fn(async () => Promise.reject(new Error('the grade filter must not open the database'))));
vi.mock('expo-sqlite', () => ({ openDatabaseAsync }));
const held = vi.hoisted(() => ({ level: 'high_school' as string | null }));
vi.mock('@/state/AccountProvider', () => ({ useSignedInSession: () => ({ account: { educationLevel: held.level } }) }));
vi.mock('@/features/topics/hooks/useTopicSummary', () => ({ useTopicSummary: () => ({ state: { status: 'ready', topic: { title: 'Algebra' }, examCount: 0 }, retry: vi.fn() }) }));
vi.mock('../templateCatalog', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../templateCatalog')>();
  return { ...actual, listGradesWithTemplates: vi.fn(actual.listGradesWithTemplates) };
});

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { router } = await import('@/testing/expoRouterStub');
const { allNamed } = await import('@/testing/elementTree');
const { findSubjectTemplates, hasGradeChoice, listGradesWithTemplates, listSubjectsWithTemplates } = await import('../templateCatalog');
const { default: BrowseSubjectsScreen } = await import('../../../../app/settings/templates/index');
const { default: BrowseQuestionsScreen } = await import('../../../../app/settings/templates/[subjectKey]');
const { default: ImportSubjectsScreen } = await import('../../../../app/topic/[id]/templates/index');

const FILE_URI = 'file:///documents/preferences/settings.json';
const SCREENS = [['browse', BrowseSubjectsScreen], ['import', ImportSubjectsScreen]] as const;
type Screen = () => ReactElement;
type PickerProps = { grades: SchoolGrade[]; grade: SchoolGrade | null; onChoose: (grade: SchoolGrade | null) => void };

const saveFile = (templateGrades: unknown) => writeFakeFile(FILE_URI, JSON.stringify({ version: 1, templateGrades }));
const savedGrades = () => (JSON.parse(readFakeFile(FILE_URI) ?? 'null') as { templateGrades: unknown } | null)?.templateGrades;
const open = async (screen: Screen) => {
  const drawn = renderHook(screen);
  await settle(60);
  return drawn;
};
const pickerOf = (tree: unknown) => allNamed(tree, 'TemplateGradePicker')[0]?.props as unknown as PickerProps | undefined;
const subjectsOf = (tree: unknown) => (allNamed(tree, 'TemplateSubjectList')[0]?.props.subjects ?? null) as unknown;
const setIdsOf = (tree: unknown) => (allNamed(tree, 'FlashList')[0]?.props.data as Array<{ kind: string; templateId: string }>).filter((row) => row.kind === 'set').map((row) => row.templateId);
const idsOf = (subjectKey: string, grade: SchoolGrade | null) => (findSubjectTemplates(subjectKey, grade)?.templates ?? []).map((template) => template.id);

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.clearAllMocks();
  // Back to the real catalogue: one test makes a grade lose its sets.
  vi.mocked(listGradesWithTemplates).mockReset();
  resetFakeFileSystem();
  held.level = 'high_school';
  params.current = { id: 'topic-1' };
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new Error('offline'))));
});
afterEach(() => {
  cleanupHooks();
  expect(fetch).not.toHaveBeenCalled();
  expect(openDatabaseAsync).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe.each(SCREENS)('the %s subjects screen', (_name, screen) => {
  it('offers exactly the grades with sets for High School, and for Elementary only once a grade changes the list (AC1)', async () => {
    for (const level of ['high_school', 'elementary'] as const) {
      held.level = level;
      const { result } = await open(screen);
      expect(pickerOf(result)?.grades, level).toEqual(hasGradeChoice(level) ? listGradesWithTemplates(level) : undefined);
      expect(subjectsOf(result), level).toEqual(listSubjectsWithTemplates(level, null, null));
    }
    held.level = 'high_school';
    expect(pickerOf((await open(screen)).result)).toMatchObject({ grades: [7, 8, 9, 10, 11, 12], grade: null });
  });

  it('has no grade picker for College, Board exam, Other or no level, even with grades saved (AC1)', async () => {
    saveFile({ elementary: 5, high_school: 8 });
    for (const level of ['college', 'board_exam', 'other', null]) {
      held.level = level;
      expect(pickerOf((await open(screen)).result), String(level)).toBeUndefined();
    }
  });

  it('shows the spinner, not All, until the saved grade is read', async () => {
    saveFile({ elementary: null, high_school: 9 });
    const drawn = renderHook(screen);
    expect(allNamed(drawn.result, 'ActivityIndicator')).toHaveLength(1);
    expect(subjectsOf(drawn.result)).toBeNull();
    await settle(60);
    expect(pickerOf(drawn.result)?.grade).toBe(9);
    expect(subjectsOf(drawn.result)).toEqual(listSubjectsWithTemplates('high_school', null, 9));
  });

  it.each([['text', '8'], ['0', 0], ['13', 13], ['an Elementary grade', 5], ['a list', [8]]])('opens as All with a damaged saved grade (%s), and a pick repairs the file (AC10)', async (_bad, value) => {
    saveFile({ elementary: null, high_school: value });
    const { result } = await open(screen);
    expect(pickerOf(result)?.grade).toBeNull();
    expect(subjectsOf(result)).toEqual(listSubjectsWithTemplates('high_school', null, null));
    pickerOf(result)?.onChoose(10);
    await settle(60);
    expect(savedGrades()).toEqual({ elementary: null, high_school: 10 });
  });

  it('opens as All when the whole file is unreadable (AC10)', async () => {
    writeFakeFile(FILE_URI, '{"version":1,"templateGr');
    expect(pickerOf((await open(screen)).result)?.grade).toBeNull();
    expect(warn).toHaveBeenCalled();
  });

  it('reads a saved grade whose sets are gone as All without rewriting the file, and shows it again when they are back', async () => {
    saveFile({ elementary: null, high_school: 10 });
    const before = readFakeFile(FILE_URI);
    vi.mocked(listGradesWithTemplates).mockReturnValue([7, 8, 9, 11, 12]);
    const without = await open(screen);
    expect(pickerOf(without.result)).toMatchObject({ grades: [7, 8, 9, 11, 12], grade: null });
    expect(subjectsOf(without.result)).toEqual(listSubjectsWithTemplates('high_school', null, null));
    expect(readFakeFile(FILE_URI)).toBe(before);
    without.unmount();
    vi.mocked(listGradesWithTemplates).mockReturnValue([7, 8, 9, 10, 11, 12]);
    expect(pickerOf((await open(screen)).result)?.grade).toBe(10);
  });
});

describe('the grade shared by browse and import (AC6)', () => {
  it('a pick in one is what the other opens with, both ways, and after a restart, offline; All is remembered too', async () => {
    const browse = await open(BrowseSubjectsScreen);
    pickerOf(browse.result)?.onChoose(8);
    expect(pickerOf(browse.result)?.grade).toBe(8);
    await settle(60);
    cleanupHooks();
    const importing = await open(ImportSubjectsScreen);
    expect(pickerOf(importing.result)?.grade).toBe(8);
    pickerOf(importing.result)?.onChoose(11);
    await settle(60);
    cleanupHooks();
    const again = await open(BrowseSubjectsScreen);
    expect(pickerOf(again.result)?.grade).toBe(11);
    expect(subjectsOf(again.result)).toEqual(listSubjectsWithTemplates('high_school', null, 11));
    pickerOf(again.result)?.onChoose(null);
    await settle(60);
    cleanupHooks();
    expect(pickerOf((await open(ImportSubjectsScreen)).result)?.grade).toBeNull();
    expect(savedGrades()).toEqual({ elementary: null, high_school: null });
  });

  it('a level change on an open screen shows the new level with its own grade, and going back finds the old one', async () => {
    saveFile({ elementary: 5, high_school: null });
    const screen = await open(BrowseSubjectsScreen);
    pickerOf(screen.result)?.onChoose(9);
    await settle(60);
    held.level = 'elementary';
    screen.rerender();
    const elementaryGrade = hasGradeChoice('elementary') ? 5 : null;
    expect(pickerOf(screen.result)?.grade ?? null).toBe(elementaryGrade);
    expect(subjectsOf(screen.result)).toEqual(listSubjectsWithTemplates('elementary', null, elementaryGrade));
    held.level = 'college';
    screen.rerender();
    expect(pickerOf(screen.result)).toBeUndefined();
    expect(subjectsOf(screen.result)).toEqual(listSubjectsWithTemplates('college', null, null));
    held.level = 'high_school';
    screen.rerender();
    expect(pickerOf(screen.result)?.grade).toBe(9);
    expect(savedGrades()).toEqual({ elementary: 5, high_school: 9 });
  });

  it('five quick taps end on the last one, on screen and in the file (AC12)', async () => {
    const screen = await open(BrowseSubjectsScreen);
    for (const grade of [8, 9, 10, null, 9] as const) pickerOf(screen.result)?.onChoose(grade);
    expect(pickerOf(screen.result)?.grade).toBe(9);
    await settle(120);
    expect(pickerOf(screen.result)?.grade).toBe(9);
    expect(savedGrades()).toEqual({ elementary: null, high_school: 9 });
  });

  it('a pick that cannot be written still filters this visit, and the next visit opens with the last grade saved', async () => {
    saveFile({ elementary: null, high_school: 8 });
    const { File } = await import('expo-file-system');
    const move = vi.spyOn(File.prototype, 'moveSync').mockImplementation(() => {
      throw new Error('disk full');
    });
    const screen = await open(BrowseSubjectsScreen);
    pickerOf(screen.result)?.onChoose(12);
    await settle(60);
    expect(subjectsOf(screen.result)).toEqual(listSubjectsWithTemplates('high_school', null, 12));
    expect(warn).toHaveBeenCalledWith('[reviewer] template grade not saved', expect.any(Error));
    move.mockRestore();
    cleanupHooks();
    expect(pickerOf((await open(BrowseSubjectsScreen)).result)?.grade).toBe(8);
  });

  // QA B1 (fixed): the screen's own earlier pick used to stay above the newer saved grade.
  it('a browse screen left open under an import screen shows the grade picked there when it is back in front', async () => {
    const browse = await open(BrowseSubjectsScreen);
    pickerOf(browse.result)?.onChoose(8);
    await settle(60);
    browse.blur();
    const importing = await open(ImportSubjectsScreen);
    pickerOf(importing.result)?.onChoose(10);
    await settle(60);
    importing.unmount();
    browse.focus();
    await settle(60);
    expect(savedGrades()).toEqual({ elementary: null, high_school: 10 });
    expect(pickerOf(browse.result)?.grade).toBe(10);
  });
});

describe('the grade in the route of a subject screen (AC11)', () => {
  const GENERAL_MATH = 'hs-general-mathematics';
  const openSubject = async (route: Record<string, string | string[] | undefined>) => {
    params.current = route;
    const screen = await open(BrowseQuestionsScreen);
    // The real router merges new params into the route and draws the screen again.
    router.setParams.mockImplementation((next: Record<string, string | undefined>) => {
      params.current = { ...params.current, ...next };
      screen.rerender();
    });
    return screen;
  };

  it.each<[string, string | string[] | undefined]>([['none', undefined], ['empty', ''], ['99', '99'], ['0', '0'], ['negative', '-7'], ['a fraction', '7.5'], ['the text "undefined"', 'undefined'], ['the text "null"', 'null'], ['a space', ' '], ['words', 'Grade 7'], ['an exponent', '1e1'], ['a very long number', '1'.repeat(400)], ['an empty list', []]])(
    'lists every set with no note and no empty state for %s',
    async (_name, grade) => {
      const { result } = await openSubject({ subjectKey: GENERAL_MATH, grade });
      expect(setIdsOf(result)).toEqual(idsOf(GENERAL_MATH, null));
      expect(allNamed(result, 'EmptyStateWithAction')).toHaveLength(0);
      const Header = allNamed(result, 'FlashList')[0].props.ListHeaderComponent as () => ReactElement;
      expect(allNamed(Header(), 'TemplateGradeNote')).toHaveLength(0);
    },
  );

  it('opens the row tapped under Grade 12 with only the Grade 12 sets, and Show all grades lists the rest without touching the saved grade', async () => {
    saveFile({ elementary: null, high_school: 12 });
    const subjects = await open(BrowseSubjectsScreen);
    (allNamed(subjects.result, 'TemplateSubjectList')[0].props.onOpen as (key: string) => void)(GENERAL_MATH);
    const route = (router.push.mock.calls[0] as unknown as [{ params: Record<string, string> }])[0].params;
    const screen = await openSubject(route);
    expect(setIdsOf(screen.result)).toEqual(idsOf(GENERAL_MATH, 12));
    expect(setIdsOf(screen.result)).not.toContain('hs-general-mathematics-g11');
    const Header = allNamed(screen.result, 'FlashList')[0].props.ListHeaderComponent as () => ReactElement;
    (allNamed(Header(), 'TemplateGradeNote')[0].props.onShowAll as () => void)();
    expect(setIdsOf(screen.result)).toEqual(idsOf(GENERAL_MATH, null));
    expect(setIdsOf(screen.result)).toContain('hs-general-mathematics-g11');
    expect(savedGrades()).toEqual({ elementary: null, high_school: 12 });
    expect(pickerOf(subjects.result)?.grade).toBe(12);
  });

  it('a grade the subject has no sets in shows the empty state, and its button lists every set', async () => {
    const screen = await openSubject({ subjectKey: GENERAL_MATH, grade: '7' });
    expect(allNamed(screen.result, 'FlashList')).toHaveLength(0);
    const empty = allNamed(screen.result, 'EmptyStateWithAction')[0].props;
    expect(empty.title).toBe('No sets for Grade 7');
    (empty.onAction as () => void)();
    expect(allNamed(screen.result, 'EmptyStateWithAction')).toHaveLength(0);
    expect(setIdsOf(screen.result)).toEqual(idsOf(GENERAL_MATH, null));
  });

  it('an unknown subject stays Subject not found, whatever the grade', async () => {
    const { result } = await openSubject({ subjectKey: 'hs-no-such-subject', grade: '8' });
    expect(allNamed(result, 'EmptyState')[0].props.title).toBe('Subject not found');
  });

  // QA B2 (fixed): a grade used to filter College and Board exam sets, which have none, and the screen said "Other grades have sets for this subject".
  it('a College or Board exam subject ignores a grade, as its sets have none', async () => {
    for (const [level, board] of [['college', null], ['board_exam', 'let']] as const) {
      const { subjectKey } = listSubjectsWithTemplates(level, board, null)[0];
      const { result } = await openSubject({ subjectKey, grade: '8' });
      expect(allNamed(result, 'EmptyStateWithAction').map((empty) => empty.props.subtitle), level).toEqual([]);
    }
  });
});
