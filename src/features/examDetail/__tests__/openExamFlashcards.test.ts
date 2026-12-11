import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('expo-router', () => import('@/testing/expoRouterStub'));

const { router } = await import('@/testing/expoRouterStub');
const { openExamFlashcards } = await import('../openExamFlashcards');

let lines: string[] = [];
beforeEach(() => {
  lines = [];
  vi.clearAllMocks();
  vi.spyOn(console, 'log').mockImplementation((line: string) => void lines.push(line));
  vi.stubGlobal('__DEV__', true);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('openExamFlashcards (AC5, AC13)', () => {
  it('pushes the topic\'s flashcards over the exam detail with from=exam', () => {
    openExamFlashcards({ topicId: 'topic-secret-id', cardCount: 24 });
    expect(router.push).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith({ pathname: '/topic/[id]/flashcards', params: { id: 'topic-secret-id', from: 'exam' } });
  });

  it('logs exactly one [action] line with the card count and no id', () => {
    openExamFlashcards({ topicId: 'topic-secret-id', cardCount: 24 });
    expect(lines).toEqual(['[action] Exam › Review with flashcards (24 cards)']);
  });

  it('says "1 card" for one', () => {
    openExamFlashcards({ topicId: 't', cardCount: 1 });
    expect(lines).toEqual(['[action] Exam › Review with flashcards (1 card)']);
  });

  it('prints nothing in a release build, and still opens the cards', () => {
    vi.stubGlobal('__DEV__', false);
    openExamFlashcards({ topicId: 't', cardCount: 24 });
    expect(lines).toEqual([]);
    expect(router.push).toHaveBeenCalledTimes(1);
  });
});
