import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
// Later batches add sets to High School Mathematics; this file counts its 60 original questions, so the catalogue the hook reads keeps only those.
vi.mock('../templateCatalog', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../templateCatalog')>();
  const { keepOriginalMathematicsSets } = await import('@/testing/originalMathematicsSets');
  return {
    ...actual,
    findSubjectTemplates: (subjectKey: string, grade: Parameters<typeof actual.findSubjectTemplates>[1]) => {
      const found = actual.findSubjectTemplates(subjectKey, grade);
      return found && subjectKey === 'hs-mathematics' ? { ...found, templates: keepOriginalMathematicsSets(found.templates) } : found;
    },
  };
});
vi.mock('../templateImportActions', () => ({ importTemplateQuestions: vi.fn() }));
const held = vi.hoisted(() => ({ ids: [] as string[], error: null as Error | null, keysOf: (_ids: string[]) => [] as string[] }));
vi.mock('../templateImportQueries', () => ({
  topicQuestionKeysKey: (topicId: string) => ['questions', 'contentKeys', { topicId }],
  readTopicQuestionKeys: () => (held.error ? Promise.reject(held.error) : Promise.resolve(held.keysOf(held.ids))),

}));
vi.mock('@/lib/query', async () => {
  const { useEffect, useState } = await import('react');
  return {
    // Reads on every mount, as the real one does: the answer, or the failure.
    useLocalQuery: ({ queryFn }: { queryFn: (signal: AbortSignal) => Promise<string[]> }) => {
      const [state, setState] = useState<{ data?: string[]; error: string | null; isFetching: boolean }>({ error: null, isFetching: true });
      const [version, setVersion] = useState(0);
      useEffect(() => {
        queryFn(new AbortController().signal).then(
          (data) => setState({ data, error: null, isFetching: false }),
          (failure: Error) => setState({ error: failure.message, isFetching: false }),
        );
      }, [version]); // eslint-disable-line react-hooks/exhaustive-deps
      return { data: state.data, error: state.error, lastFailure: state.error ? 'error' : null, isFetching: state.isFetching, refetch: () => { setState({ error: null, isFetching: true }); setVersion((n) => n + 1); } };
    },
  };
});

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { AccessibilityInfo } = await import('@/testing/reactNativeStub');
const { router } = await import('@/testing/expoRouterStub');
const { importTemplateQuestions } = await import('../templateImportActions');
const { findSubjectTemplates } = await import('../templateCatalog');
const { useTemplateQuestionPicker } = await import('../hooks/useTemplateQuestionPicker');
const { buildTemplateItemKey } = await import('../templateQuestions');

const importInto = vi.mocked(importTemplateQuestions);
const SUBJECT = 'hs-mathematics';
const sets = findSubjectTemplates(SUBJECT, null)?.templates ?? [];
const allIds = sets.flatMap((template) => template.items.map((item) => item.id));
const allItems = sets.flatMap((template) => template.items);
// `held.ids` are template item ids; what the topic holds is their content.
held.keysOf = (ids) => allItems.filter((item) => ids.includes(item.id)).map(buildTemplateItemKey);

const mount = (subjectKey = SUBJECT) => renderHook(() => useTemplateQuestionPicker('topic-1', 'Algebra', subjectKey));

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  held.ids = [];
  held.error = null;
});

describe('the question picker hook', () => {
  it('starts with nothing ticked and the Import count at zero once the ids are read', async () => {
    const hook = mount();
    expect(hook.result.status).toBe('loading');
    await settle();
    expect(hook.result.status).toBe('ready');
    expect(hook.result.selectedCount).toBe(0);
    expect(hook.result.rows.map((row) => row.kind)).toEqual(['set', 'set', 'set']);
  });

  it('ticks a whole set, then clears it; a mixed set ticks the rest', async () => {
    const hook = mount();
    await settle();
    const size = sets[0].items.length;
    hook.result.toggleSet(sets[0].id);
    expect(hook.result.selectedCount).toBe(size);
    hook.result.toggleQuestion(sets[0].items[0].id);
    expect(hook.result.selectedCount).toBe(size - 1);
    hook.result.toggleSet(sets[0].id);
    expect(hook.result.selectedCount).toBe(size);
    hook.result.toggleSet(sets[0].id);
    expect(hook.result.selectedCount).toBe(0);
  });

  it('Select all ticks every question not yet in the topic, then reads Clear (25 in: 35 selected)', async () => {
    held.ids = allIds.slice(0, 25);
    const hook = mount();
    await settle();
    expect(hook.result.isAllSelected).toBe(false);
    hook.result.toggleAll();
    expect(hook.result.selectedCount).toBe(35);
    expect(hook.result.isAllSelected).toBe(true);
    hook.result.toggleAll();
    expect(hook.result.selectedCount).toBe(0);
  });

  it('never ticks or counts a question already in the topic, and says nothing is left when all are in', async () => {
    held.ids = allIds;
    const hook = mount();
    await settle();
    hook.result.toggleQuestion(allIds[0]);
    hook.result.toggleSet(sets[0].id);
    hook.result.toggleAll();
    expect(hook.result.selectedCount).toBe(0);
    expect(hook.result.hasNothingLeft).toBe(true);
    await hook.result.importSelected();
    expect(importInto).not.toHaveBeenCalled();
  });

  it('opens and closes a set without losing its ticks', async () => {
    const hook = mount();
    await settle();
    hook.result.toggleExpanded(sets[0].id);
    hook.result.toggleQuestion(sets[0].items[1].id);
    expect(hook.result.rows).toHaveLength(3 + sets[0].items.length);
    hook.result.toggleExpanded(sets[0].id);
    expect(hook.result.rows).toHaveLength(3);
    expect(hook.result.selectedCount).toBe(1);
  });

  it('imports the ticked questions in catalogue order once on a double tap, announces, and goes back to the topic', async () => {
    const write = deferred<{ status: 'imported'; count: number }>();
    importInto.mockReturnValue(write.promise);
    const hook = mount();
    await settle();
    hook.result.toggleQuestion(sets[1].items[2].id);
    hook.result.toggleQuestion(sets[0].items[3].id);
    const importSelected = hook.result.importSelected;
    void importSelected();
    void importSelected();
    expect(importInto).toHaveBeenCalledTimes(1);
    expect(importInto.mock.calls[0][1].map((item) => item.id)).toEqual([sets[0].items[3].id, sets[1].items[2].id]);
    expect(hook.result.isImporting).toBe(true);
    write.resolve({ status: 'imported', count: 2 });
    await settle();
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('2 questions added to Algebra.');
    expect(router.dismissTo).toHaveBeenCalledWith({ pathname: '/topic/[id]', params: { id: 'topic-1' } });
    await hook.result.importSelected();
    expect(importInto).toHaveBeenCalledTimes(1);
  });

  it('freezes the ticks while the import is being written', async () => {
    const write = deferred<{ status: 'imported'; count: number }>();
    importInto.mockReturnValue(write.promise);
    const hook = mount();
    await settle();
    hook.result.toggleSet(sets[0].id);
    const sent = hook.result.selectedCount;
    void hook.result.importSelected();
    expect(hook.result.isImporting).toBe(true);
    hook.result.toggleSet(sets[1].id);
    expect(hook.result.selectedCount).toBe(sent);
  });

  it('keeps the ticks and shows the error when the write fails, and can be tried again', async () => {
    importInto.mockRejectedValueOnce(new Error('disk full')).mockResolvedValueOnce({ status: 'imported', count: 1 });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const hook = mount();
    await settle();
    hook.result.toggleQuestion(allIds[0]);
    await hook.result.importSelected();
    expect(hook.result.notice).toBe('Could not add the questions. Nothing was changed. Try again.');
    expect(hook.result.selectedCount).toBe(1);
    expect(hook.result.isImporting).toBe(false);
    expect(router.dismissTo).not.toHaveBeenCalled();
    await hook.result.importSelected();
    expect(router.dismissTo).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('shows the topic gone and does not leave when it was deleted meanwhile', async () => {
    importInto.mockResolvedValue({ status: 'missing' });
    const hook = mount();
    await settle();
    hook.result.toggleQuestion(allIds[0]);
    await hook.result.importSelected();
    expect(hook.result.isTopicGone).toBe(true);
    expect(router.dismissTo).not.toHaveBeenCalled();
  });

  it('does not import blind when the ids could not be read, and reads again on Try again', async () => {
    held.error = new Error('read failed');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const hook = mount();
    await settle();
    expect(hook.result.status).toBe('read_failed');
    hook.result.toggleQuestion(allIds[0]);
    await hook.result.importSelected();
    expect(importInto).not.toHaveBeenCalled();
    held.error = null;
    hook.result.retryRead();
    await settle();
    expect(hook.result.status).toBe('ready');
    warn.mockRestore();
  });

  it('says unknown for a subject the app does not have', async () => {
    expect(mount('hs-no-such-subject').result.status).toBe('unknown');
  });

  it('neither sets state nor navigates once the screen has closed', async () => {
    const write = deferred<{ status: 'imported'; count: number }>();
    importInto.mockReturnValue(write.promise);
    const hook = mount();
    await settle();
    hook.result.toggleQuestion(allIds[0]);
    void hook.result.importSelected();
    hook.unmount();
    write.resolve({ status: 'imported', count: 1 });
    await settle();
    expect(router.dismissTo).not.toHaveBeenCalled();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});

describe('a topic holds at most 100 questions (AC26)', () => {
  /** The topic holds 60 questions of its own: none is from this subject. */
  const holdOwnQuestions = (count: number) => {
    held.keysOf = () => Array.from({ length: count }, (_, index) => `typed-${index}`);
    held.ids = ['any'];
  };
  afterEach(() => {
    held.keysOf = (ids) => allItems.filter((item) => ids.includes(item.id)).map(buildTemplateItemKey);
  });

  it('Select all of a subject of 60 into a topic of 60 turns Import off and says how many to untick; unticking down to 40 turns it on', async () => {
    holdOwnQuestions(60);
    importInto.mockResolvedValue({ status: 'imported', count: 40 });
    const hook = mount();
    await settle();
    hook.result.toggleAll();
    expect(hook.result.selectedCount).toBe(60);
    expect(hook.result.isOverLimit).toBe(true);
    expect(hook.result.limitNote).toBe('You picked 60, but this topic has room for 40. Untick 20 to continue.');
    await hook.result.importSelected();
    expect(importInto).not.toHaveBeenCalled();

    // The sets hold 17, 22 and 21: unticking the 22 leaves 38, and two more ticks make 40, the room left.
    expect(sets.map((template) => template.items.length)).toEqual([17, 22, 21]);
    hook.result.toggleSet(sets[1].id);
    expect(hook.result.selectedCount).toBe(38);
    expect(hook.result.isOverLimit).toBe(false);
    hook.result.toggleQuestion(sets[1].items[0].id);
    hook.result.toggleQuestion(sets[1].items[1].id);
    expect(hook.result.selectedCount).toBe(40);
    expect(hook.result.isOverLimit).toBe(false);
    expect(hook.result.limitNote).toBeNull();
    await hook.result.importSelected();
    expect(importInto).toHaveBeenCalledTimes(1);
    expect(importInto.mock.calls[0][1]).toHaveLength(40);
  });

  it('says the topic is full, with Import off, at 100, and still lets ticks be made', async () => {
    holdOwnQuestions(100);
    const hook = mount();
    await settle();
    hook.result.toggleQuestion(allIds[0]);
    expect(hook.result.selectedCount).toBe(1);
    expect(hook.result.isOverLimit).toBe(true);
    expect(hook.result.limitNote).toBe('This topic is full. It holds up to 100 questions.');
    await hook.result.importSelected();
    expect(importInto).not.toHaveBeenCalled();
  });

  it('treats a topic over 100 as full', async () => {
    holdOwnQuestions(130);
    const hook = mount();
    await settle();
    expect(hook.result.limitNote).toBe('This topic is full. It holds up to 100 questions.');
  });

  it('shows no note while the ticks fit', async () => {
    holdOwnQuestions(60);
    const hook = mount();
    await settle();
    hook.result.toggleQuestion(allIds[0]);
    expect(hook.result.limitNote).toBeNull();
    expect(hook.result.isOverLimit).toBe(false);
  });

  it('keeps the ticks, stays on the screen and reads the topic again when it filled before the write', async () => {
    holdOwnQuestions(60);
    importInto.mockResolvedValue({ status: 'full' });
    const hook = mount();
    await settle();
    sets[0].items.forEach((item) => hook.result.toggleQuestion(item.id));
    holdOwnQuestions(100);
    await hook.result.importSelected();
    await settle();
    expect(router.dismissTo).not.toHaveBeenCalled();
    expect(hook.result.isImporting).toBe(false);
    expect(hook.result.selectedCount).toBe(17);
    expect(hook.result.limitNote).toBe('This topic is full. It holds up to 100 questions.');
    expect(hook.result.notice).toBeNull();
  });
});

describe('the question picker hook with a grade', () => {
  it('lists only the sets that cover the grade, and Select all ticks only their questions', async () => {
    // General Mathematics: three 11-12 sets and a Grade 11 set, so Grade 12 must leave the Grade 11 set out (every Mathematics set covers Grade 8).
    const subjectKey = 'hs-general-mathematics';
    const everySet = findSubjectTemplates(subjectKey, null)?.templates ?? [];
    const listed = findSubjectTemplates(subjectKey, 12)?.templates ?? [];
    expect(listed.length).toBeGreaterThan(0);
    expect(listed.length).toBeLessThan(everySet.length);
    const hook = renderHook(() => useTemplateQuestionPicker('topic-1', 'Algebra', subjectKey, '12'));
    await settle();
    expect(hook.result.grade).toBe(12);
    const shown = hook.result.rows.map((row) => row.kind === 'set' && row.templateId);
    expect(shown).toEqual(listed.map((template) => template.id));
    expect(shown).not.toContain('hs-general-mathematics-g11');
    hook.result.toggleAll();
    expect(hook.result.selectedCount).toBe(listed.reduce((total, template) => total + template.items.length, 0));
  });

  it('lists every set for a missing or unknown grade, and says so for a subject with none in the grade', async () => {
    const all = renderHook(() => useTemplateQuestionPicker('topic-1', 'Algebra', SUBJECT, '99'));
    await settle();
    expect(all.result).toMatchObject({ status: 'ready', grade: null });
    expect(all.result.rows).toHaveLength(sets.length);
    const none = renderHook(() => useTemplateQuestionPicker('topic-1', 'Algebra', SUBJECT, '12'));
    await settle();
    expect(none.result).toMatchObject({ status: 'no_grade_sets', grade: 12, rows: [], selectedCount: 0 });
  });
});
