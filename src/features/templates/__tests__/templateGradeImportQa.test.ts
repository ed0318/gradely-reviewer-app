import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactElement } from 'react';
import { insertTopic } from '@/db/repositories/topics';
import { buildTopic } from '@/db/testing/fixtures';
import type { TestDatabase } from '@/db/testing/memoryDatabase';
import { findSubjectTemplates } from '../templateCatalog';
import type { SchoolGrade } from '../templateTypes';

/**
 * QA (T5, per-grade templates): importing from a list filtered by grade, through the real import screen, hooks and write on real SQLite
 * (AC8, AC9, AC11, AC13). General Mathematics is used because its Grade 11 set is hidden under Grade 12. Counts come from the catalogue.
 */
vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/theme/press', () => import('@/testing/themeStub'));
const params = vi.hoisted(() => ({ current: {} as Record<string, string | undefined> }));
vi.mock('expo-router', async () => ({ ...(await import('@/testing/expoRouterStub')), useLocalSearchParams: () => params.current }));
for (const component of ['BackBar', 'Button', 'EmptyState', 'EmptyStateWithAction', 'Icon', 'InfoNote', 'PushedScreenHeader', 'Screen']) {
  vi.doMock(`@/components/${component}`, () => import('@/testing/componentStubs'));
}
vi.mock('@shopify/flash-list', () => ({ FlashList: Object.assign(() => null, { displayName: 'FlashList' }) }));
vi.mock('expo-sqlite', async () => ({ openDatabaseAsync: async () => (await import('@/db/testing/memoryDatabase')).openMemoryDatabase() }));
vi.mock('expo-crypto', async () => ({ randomUUID: (await import('node:crypto')).randomUUID }));
vi.mock('expo-file-system', () => import('../../backup/__tests__/fakeFileSystem'));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { router } = await import('@/testing/expoRouterStub');
const { allNamed, collectElements, textsIn } = await import('@/testing/elementTree');
const { openDatabase } = await import('@/db/client');
const { importTemplateQuestions } = await import('../templateImportActions');
const { default: ImportQuestionsScreen } = await import('../../../../app/topic/[id]/templates/[subjectKey]');

const SUBJECT = 'hs-general-mathematics';
const itemsOf = (grade: SchoolGrade | null) => (findSubjectTemplates(SUBJECT, grade)?.templates ?? []).flatMap((template) => template.items);
const GRADE_12 = itemsOf(12);
const ALL = itemsOf(null);
const HIDDEN = ALL.filter((item) => !GRADE_12.includes(item));

type FooterProps = { label: string; isDisabled: boolean; onImport: () => Promise<void> };
type SetRow = { kind: string; templateId: string; alreadyInCount: number; questionCount: number; tickState: string };

let database: TestDatabase;
let topicNumber = 0;
let topicId = '';
const questionsInTopic = async () => (await database.getAllAsync<{ question: string }>('SELECT question FROM topic_questions WHERE topic_id = ? ORDER BY sorting_order', topicId)).map((row) => row.question);
const open = async (grade?: string, subjectKey = SUBJECT) => {
  params.current = { id: topicId, subjectKey, grade };
  const screen = renderHook(ImportQuestionsScreen as () => ReactElement);
  router.setParams.mockImplementation((next: Record<string, string | undefined>) => {
    params.current = { ...params.current, ...next };
    screen.rerender();
  });
  await settle(80);
  return screen;
};
const footerOf = (tree: unknown) => allNamed(tree, 'TemplateImportFooter')[0]?.props as unknown as FooterProps | undefined;
const setRowsOf = (tree: unknown) => (allNamed(tree, 'FlashList')[0].props.data as SetRow[]).filter((row) => row.kind === 'set');
const selectAllOf = (tree: unknown) => allNamed(tree, 'Text').find((element) => element.props.accessibilityRole === 'button');
const tapSelectAll = (tree: unknown) => (selectAllOf(tree)?.props.onPress as () => void)();
const showAllGrades = (tree: unknown) => {
  const note = collectElements(allNamed(tree, 'FlashList')[0].props.ListHeaderComponent).find((element) => typeof element.props.onShowAll === 'function');
  (note?.props.onShowAll as () => void)();
};

beforeEach(async () => {
  vi.clearAllMocks();
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new Error('offline'))));
  database = (await openDatabase()) as TestDatabase;
  topicId = `topic-grade-${(topicNumber += 1)}`;
  await insertTopic(database, buildTopic({ id: topicId, title: 'Algebra' }));
});
afterEach(() => {
  cleanupHooks();
  expect(fetch).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
});

describe('importing with a grade picked (AC8)', () => {
  it('Select all ticks only the listed questions not yet in the topic, the button counts them, and only they are written', async () => {
    expect(HIDDEN.length).toBeGreaterThan(0);
    await importTemplateQuestions(topicId, [GRADE_12[0], GRADE_12[4], HIDDEN[0]]);
    const screen = await open('12');
    expect(setRowsOf(screen.result).map((row) => row.templateId)).toEqual((findSubjectTemplates(SUBJECT, 12)?.templates ?? []).map((template) => template.id));
    expect(setRowsOf(screen.result)[0].alreadyInCount).toBe(2);
    tapSelectAll(screen.result);
    const left = GRADE_12.length - 2;
    expect(textsIn(screen.result)).toContain(`${left} selected`);
    expect(footerOf(screen.result)).toMatchObject({ label: `Import ${left} questions`, isDisabled: false });
    await footerOf(screen.result)?.onImport();
    await settle(80);
    const held = await questionsInTopic();
    expect(held).toHaveLength(GRADE_12.length + 1);
    expect(new Set(held).size).toBe(held.length);
    expect([...held].sort()).toEqual([...GRADE_12, HIDDEN[0]].map((item) => item.question).sort());
    expect(router.dismissTo).toHaveBeenCalledWith({ pathname: '/topic/[id]', params: { id: topicId } });
  });

  it('a set imported under one grade reads as already in under every other grade, and cannot be added twice', async () => {
    await importTemplateQuestions(topicId, GRADE_12);
    for (const grade of ['11', '12', undefined]) {
      const { result } = await open(grade);
      for (const row of setRowsOf(result)) {
        const isHeld = (findSubjectTemplates(SUBJECT, 12)?.templates ?? []).some((template) => template.id === row.templateId);
        expect(row.alreadyInCount, `${row.templateId} ${grade}`).toBe(isHeld ? row.questionCount : 0);
      }
      cleanupHooks();
    }
    const { result } = await open('12');
    expect(footerOf(result)).toMatchObject({ label: 'Nothing left to import', isDisabled: true });
    expect(selectAllOf(result)).toBeUndefined();
    expect(await questionsInTopic()).toHaveLength(GRADE_12.length);
  });

  it('Show all grades keeps the ticks, adds none of its own, and Select all then covers every set', async () => {
    const screen = await open('12');
    tapSelectAll(screen.result);
    showAllGrades(screen.result);
    expect(footerOf(screen.result)?.label).toBe(`Import ${GRADE_12.length} questions`);
    const states = Object.fromEntries(setRowsOf(screen.result).map((row) => [row.templateId, row.tickState]));
    expect(states['hs-general-mathematics-g11']).toBe('none');
    expect(states['hs-general-mathematics-functions-and-graphs']).toBe('all');
    tapSelectAll(screen.result);
    expect(textsIn(screen.result)).toContain(`${ALL.length} selected`);
  });
});

describe('a grade the subject has no sets in, on the import screen (AC11)', () => {
  it('shows the empty state with nothing to select or import, and its button lists every set', async () => {
    const screen = await open('8');
    expect(allNamed(screen.result, 'EmptyStateWithAction')[0].props).toMatchObject({ title: 'No sets for Grade 8', actionLabel: 'Show all grades' });
    expect(footerOf(screen.result)).toBeUndefined();
    expect(selectAllOf(screen.result)).toBeUndefined();
    expect(allNamed(screen.result, 'FlashList')).toHaveLength(0);
    (allNamed(screen.result, 'EmptyStateWithAction')[0].props.onAction as () => void)();
    await settle(80);
    expect(setRowsOf(screen.result)).toHaveLength(findSubjectTemplates(SUBJECT, null)?.templates.length ?? 0);
    expect(footerOf(screen.result)).toMatchObject({ label: 'Import questions', isDisabled: true });
  });

  it.each(['99', '0', 'abc', '', undefined])('lists every set for the route grade %s', async (grade) => {
    const { result } = await open(grade);
    expect(setRowsOf(result)).toHaveLength(findSubjectTemplates(SUBJECT, null)?.templates.length ?? 0);
    expect(allNamed(result, 'EmptyStateWithAction')).toHaveLength(0);
  });
});

describe('a topic filled from the old sets (AC9)', () => {
  it('keeps its questions and is recognised under each grade its span covers', async () => {
    const [old] = findSubjectTemplates('hs-mathematics', null)?.templates ?? [];
    await importTemplateQuestions(topicId, old.items);
    const before = await questionsInTopic();
    expect([...before].sort()).toEqual(old.items.map((item) => item.question).sort());
    for (const grade of ['7', '8', '9', '10']) {
      const { result } = await open(grade, 'hs-mathematics');
      expect(setRowsOf(result).find((row) => row.templateId === old.id), grade).toMatchObject({ alreadyInCount: old.items.length, tickState: 'all' });
      cleanupHooks();
    }
    expect(await questionsInTopic()).toEqual(before);
  });
});
