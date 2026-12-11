import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Topic } from '@/db/records';
import { buildTopic } from '@/db/testing/fixtures';

/**
 * Baseline for the query-layer move (docs/specs/reviewer-query-layer.md, T7): the topic header's states,
 * the rename shown in place with no read, and the change signal reaching a header on screen. Refocus
 * read counts are left out: Wave B changes them.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/db/client', () => ({ openDatabase: vi.fn(async () => ({})) }));
vi.mock('@/db/repositories/topics', () => ({ getTopic: vi.fn() }));
vi.mock('@/db/repositories/exams', () => ({ countExamsByTopic: vi.fn() }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { getTopic } = await import('@/db/repositories/topics');
const { countExamsByTopic } = await import('@/db/repositories/exams');
const { announceTopicsChanged } = await import('../topicsChangeSignal');
const { useTopicSummary } = await import('../hooks/useTopicSummary');

const TOPIC = buildTopic({ id: 'topic-1', title: 'Algebra' });

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.mocked(getTopic).mockResolvedValue(TOPIC);
  vi.mocked(countExamsByTopic).mockResolvedValue(2);
});

describe('useTopicSummary (baseline before the query layer)', () => {
  it('reads the topic and its exam count once on open', async () => {
    const hook = renderHook(() => useTopicSummary('topic-1'));
    expect(hook.result.state.status).toBe('loading');
    await settle();
    expect(getTopic).toHaveBeenCalledTimes(1);
    expect(getTopic).toHaveBeenCalledWith(expect.anything(), 'topic-1');
    expect(countExamsByTopic).toHaveBeenCalledWith(expect.anything(), 'topic-1');
    expect(hook.result.state).toEqual({ status: 'ready', topic: TOPIC, examCount: 2 });
  });

  it('says missing for a topic deleted elsewhere', async () => {
    vi.mocked(getTopic).mockResolvedValue(null);
    const hook = renderHook(() => useTopicSummary('gone'));
    await settle();
    expect(hook.result.state).toEqual({ status: 'missing' });
  });

  it('a rename shows at once and reads nothing', async () => {
    const hook = renderHook(() => useTopicSummary('topic-1'));
    await settle();
    hook.result.applyHeader({ title: 'Algebra 2 ñ', subjectLabel: 'Math', generalDirections: 'Choose.' });
    await settle();
    expect(getTopic).toHaveBeenCalledTimes(1);
    expect(hook.result.state).toMatchObject({ status: 'ready', topic: { id: 'topic-1', title: 'Algebra 2 ñ', subjectLabel: 'Math', generalDirections: 'Choose.' } });
  });

  it('a change elsewhere re-reads the header on screen, e.g. the exam count after an exam is made', async () => {
    const hook = renderHook(() => useTopicSummary('topic-1'));
    await settle();
    vi.mocked(countExamsByTopic).mockResolvedValue(3);
    announceTopicsChanged();
    await settle();
    expect(getTopic).toHaveBeenCalledTimes(2);
    expect(hook.result.state).toMatchObject({ status: 'ready', examCount: 3 });
  });

  it('a topic deleted while its header is open turns to missing on the next read', async () => {
    const hook = renderHook(() => useTopicSummary('topic-1'));
    await settle();
    vi.mocked(getTopic).mockResolvedValue(null);
    announceTopicsChanged();
    await settle();
    expect(hook.result.state).toEqual({ status: 'missing' });
  });

  it('says error when the first read fails, keeps the header when a later one fails, and Try again reads again', async () => {
    vi.mocked(getTopic).mockRejectedValueOnce(new Error('disk'));
    const hook = renderHook(() => useTopicSummary('topic-1'));
    await settle();
    expect(hook.result.state).toEqual({ status: 'error' });
    hook.result.retry();
    await settle();
    expect(hook.result.state).toMatchObject({ status: 'ready', topic: TOPIC });
    vi.mocked(getTopic).mockRejectedValueOnce(new Error('disk'));
    announceTopicsChanged();
    await settle();
    expect(hook.result.state).toMatchObject({ status: 'ready', topic: TOPIC });
  });

  it('sets nothing when the screen closes while the read is out', async () => {
    const pending = deferred<Topic | null>();
    vi.mocked(getTopic).mockReturnValueOnce(pending.promise);
    const hook = renderHook(() => useTopicSummary('topic-1'));
    hook.unmount();
    pending.resolve(TOPIC);
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});
