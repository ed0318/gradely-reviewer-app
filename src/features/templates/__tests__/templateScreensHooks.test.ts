import { afterEach, describe, expect, it, vi } from 'vitest';
import type { EducationLevel } from '@/api/educationLevel';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));

const session = { level: 'high_school' as EducationLevel | undefined, other: undefined as string | undefined };
vi.mock('@/state/AccountProvider', () => ({ useSignedInSession: () => ({ account: { educationLevel: session.level, educationLevelOther: session.other } }) }));

const query = { data: undefined as string[] | undefined, enabled: true };
vi.mock('@/lib/query', () => ({
  useLocalQuery: (options: { enabled?: boolean }) => {
    query.enabled = options.enabled ?? true;
    return { data: query.data };
  },
}));
vi.mock('../templateActions', () => ({ subjectImportedKey: (subjectKey: string) => ['topics', 'templateSubjectImported', { subjectKey }], readImportedTemplateIds: async () => [] }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { useTemplateSubjects } = await import('../hooks/useTemplateSubjects');
const { useSubjectTopics } = await import('../hooks/useSubjectTopics');

afterEach(() => {
  cleanupHooks();
  session.level = 'high_school';
  session.other = undefined;
  query.data = undefined;
  query.enabled = true;
});

describe('useTemplateSubjects', () => {
  it('splits a High School student\'s 12 subjects into 4 with topics and 8 coming soon, each in gradely-app order', () => {
    const { result } = renderHook(() => useTemplateSubjects());
    expect(result.readySubjects.map((subject) => subject.subject)).toEqual(['Filipino', 'English', 'Mathematics', 'Science']);
    expect(result.comingSoonSubjects).toHaveLength(8);
    expect(result.comingSoonSubjects[0].subject).toBe('Araling Panlipunan');
    expect(result.isBoardComingSoon).toBe(false);
  });

  it('gives College 3 ready and 6 coming soon, and nothing when the level is Other or not set', () => {
    session.level = 'college';
    const college = renderHook(() => useTemplateSubjects());
    expect([college.result.readySubjects.length, college.result.comingSoonSubjects.length]).toEqual([3, 6]);

    session.level = 'other';
    session.other = 'Reviewing for a quiz bee';
    const other = renderHook(() => useTemplateSubjects());
    expect(other.result.readySubjects).toEqual([]);
    expect(other.result.otherText).toBe('Reviewing for a quiz bee');

    session.level = undefined;
    expect(renderHook(() => useTemplateSubjects()).result.level).toBeNull();
  });

  it('shows LET\'s two subjects, and "coming soon" for the boards that have no questions yet', () => {
    session.level = 'board_exam';
    expect(renderHook(() => useTemplateSubjects()).result.readySubjects.map((subject) => subject.subject)).toEqual(['General Education', 'Professional Education']);
    const hook = renderHook(() => useTemplateSubjects());
    hook.result.setBoardKey('nle');
    expect(hook.result.boardKey).toBe('nle');
    expect(hook.result.isBoardComingSoon).toBe(true);
    expect(hook.result.readySubjects).toEqual([]);
    expect(hook.result.comingSoonSubjects).toEqual([]);
  });
});

describe('useSubjectTopics', () => {
  it('gives the subject and its topics at once, with no "Added" marks before the read answers', () => {
    const { result } = renderHook(() => useSubjectTopics('hs-science'));
    expect(result.subject?.subject).toBe('Science');
    expect(result.topics).toHaveLength(3);
    expect(result.addedIds.size).toBe(0);
    expect(query.enabled).toBe(true);
  });

  it('marks the topics the read says are on this phone', () => {
    query.data = ['hs-science-matter-and-chemistry'];
    const { result } = renderHook(() => useSubjectTopics('hs-science'));
    expect([...result.addedIds]).toEqual(['hs-science-matter-and-chemistry']);
  });

  it('does not read for a subject coming soon or a key the app lacks, and says which', () => {
    const comingSoon = renderHook(() => useSubjectTopics('hs-araling-panlipunan'));
    expect(comingSoon.result.subject).not.toBeNull();
    expect(comingSoon.result.topics).toEqual([]);
    expect(query.enabled).toBe(false);

    const unknown = renderHook(() => useSubjectTopics('zz-nothing'));
    expect(unknown.result.subject).toBeNull();
    expect(unknown.result.topics).toEqual([]);
  });
});
