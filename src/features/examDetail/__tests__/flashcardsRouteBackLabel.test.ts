import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactElement } from 'react';

// app/topic/[id]/flashcards.tsx: the header Back says where it returns to (AC5). The flashcards feature itself is untouched.
vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
const params = vi.hoisted(() => ({ current: {} as Record<string, string> }));
vi.mock('expo-router', () => ({ useLocalSearchParams: () => params.current }));
vi.mock('@/components/PushedScreenHeader', () => import('@/testing/componentStubs'));
vi.mock('@/components/Screen', () => import('@/testing/componentStubs'));
vi.mock('@/features/flashcards/components/FlashcardsBody', () => ({ FlashcardsBody: Object.assign(() => null, { displayName: 'FlashcardsBody' }) }));
vi.mock('@/features/flashcards/hooks/useFlashcardData', () => ({ useFlashcardData: vi.fn(() => ({ data: { status: 'loading' }, retry: vi.fn() })) }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed } = await import('@/testing/elementTree');
const { useFlashcardData } = await import('@/features/flashcards/hooks/useFlashcardData');
const { default: FlashcardsScreen } = await import('../../../../app/topic/[id]/flashcards');

const headerOf = (tree: unknown) => allNamed(tree as ReactElement, 'PushedScreenHeader')[0].props as { backLabel: string; eyebrow: string; title: string };

afterEach(() => cleanupHooks());
beforeEach(() => vi.clearAllMocks());

describe('the flashcards header Back', () => {
  it('reads "Exam" when opened from the exam, and reads the topic\'s deck', () => {
    params.current = { id: 'topic-1', from: 'exam' };
    const tree = renderHook(() => FlashcardsScreen()).result;
    expect(headerOf(tree)).toMatchObject({ backLabel: 'Exam', eyebrow: 'STUDY', title: 'Flashcards' });
    expect(useFlashcardData).toHaveBeenCalledWith('topic-1');
  });

  it.each([[{ id: 'topic-1' }], [{ id: 'topic-1', from: 'somewhere' }]])('reads "Topic" otherwise (%o)', (given) => {
    params.current = given;
    expect(headerOf(renderHook(() => FlashcardsScreen()).result).backLabel).toBe('Topic');
  });
});

describe('from=exam changes only the Back label (AC5, AC6, AC7)', () => {
  const bodyOf = (tree: unknown) => allNamed(tree as ReactElement, 'FlashcardsBody')[0].props as Record<string, unknown>;
  const READY = { status: 'ready', topic: { id: 'topic-1', title: 'Señora Ñañez: Filipino 1 🇵🇭' }, questions: [], state: { knownIds: new Set(['q1']), prefs: { order: 'topic', subset: 'all' } } };

  it('the deck is read by topic id alone, and the deck screen gets the very same data and retry from the exam as from the topic', () => {
    const retry = vi.fn();
    vi.mocked(useFlashcardData).mockReturnValue({ data: READY, retry } as unknown as ReturnType<typeof useFlashcardData>);
    params.current = { id: 'topic-1' };
    const fromTopic = bodyOf(renderHook(() => FlashcardsScreen()).result);
    params.current = { id: 'topic-1', from: 'exam' };
    const fromExam = bodyOf(renderHook(() => FlashcardsScreen()).result);
    expect(Object.keys(fromExam).sort()).toEqual(['data', 'onRetry']);
    expect(fromExam).toEqual(fromTopic);
    expect(fromExam.data).toBe(READY);
    expect(fromExam.onRetry).toBe(retry);
    for (const call of vi.mocked(useFlashcardData).mock.calls) expect(call).toEqual(['topic-1']);
  });

  it('the header keeps the same eyebrow and title from the exam', () => {
    params.current = { id: 'topic-1' };
    const fromTopic = headerOf(renderHook(() => FlashcardsScreen()).result);
    params.current = { id: 'topic-1', from: 'exam' };
    const fromExam = headerOf(renderHook(() => FlashcardsScreen()).result);
    expect({ ...fromExam, backLabel: 'x' }).toEqual({ ...fromTopic, backLabel: 'x' });
  });
});
