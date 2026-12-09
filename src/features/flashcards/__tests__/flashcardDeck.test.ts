import { describe, expect, it } from 'vitest';
import type { TopicQuestion } from '@/db/records';
import { buildDeck, countCards, describeCardAnswer, describeCardType, NO_GUIDE_TEXT, pluralCards, resolveSwipe, shuffleCards } from '../flashcardDeck';

const base = (id: string, order: number) => ({ id, topicId: 't', question: `Question ${id}`, point: 1, sortingOrder: order });
const identification = (id: string, order: number): TopicQuestion => ({ ...base(id, order), type: 'identification', answer: `Answer ${id}` });
const QUESTIONS = [identification('a', 1), identification('b', 2), identification('c', 3), identification('d', 4)];
const ids = (cards: readonly TopicQuestion[]) => cards.map((card) => card.id);

describe('countCards', () => {
  it('counts known cards among the current questions only', () => {
    expect(countCards(QUESTIONS, new Set(['a', 'c']))).toEqual({ total: 4, known: 2, learning: 2 });
  });

  it('ignores a mark left by a deleted question', () => {
    expect(countCards(QUESTIONS, new Set(['gone', 'a']))).toEqual({ total: 4, known: 1, learning: 3 });
  });
});

describe('buildDeck', () => {
  it('keeps the topic order for In order and All', () => {
    expect(ids(buildDeck(QUESTIONS, new Set(['a']), { order: 'in_order', subset: 'all' }))).toEqual(['a', 'b', 'c', 'd']);
  });

  it('keeps only the cards not known for Still learning, in order', () => {
    expect(ids(buildDeck(QUESTIONS, new Set(['b', 'gone']), { order: 'in_order', subset: 'still_learning' }))).toEqual(['a', 'c', 'd']);
  });

  it('is empty when every card is known and Still learning is chosen', () => {
    expect(buildDeck(QUESTIONS, new Set(['a', 'b', 'c', 'd']), { order: 'in_order', subset: 'still_learning' })).toEqual([]);
  });

  it('shuffles the chosen subset once, with the given random numbers, and leaves the input alone', () => {
    const input = [...QUESTIONS];
    const never = () => 0; // always swaps with the first slot
    const deck = buildDeck(input, new Set(['a']), { order: 'shuffled', subset: 'still_learning' }, never);
    expect(ids(deck)).toEqual(['c', 'd', 'b']);
    expect(input).toEqual(QUESTIONS);
  });
});

describe('shuffleCards', () => {
  it('keeps every item exactly once for any random source', () => {
    const items = Array.from({ length: 50 }, (_, index) => index);
    const shuffled = shuffleCards(items);
    expect([...shuffled].sort((a, b) => a - b)).toEqual(items);
  });
});

describe('describeCardAnswer', () => {
  it('shows the correct choice for multiple choice', () => {
    const question: TopicQuestion = {
      ...base('m', 1),
      type: 'multiple',
      choices: [
        { id: '1', choiceText: 'Two', isCorrect: false },
        { id: '2', choiceText: 'Four', isCorrect: true },
      ],
    };
    expect(describeCardAnswer(question)).toBe('Four');
  });

  it('shows True or False', () => {
    expect(describeCardAnswer({ ...base('t', 1), type: 'truefalse', answerIsTrue: true })).toBe('True');
    expect(describeCardAnswer({ ...base('f', 1), type: 'truefalse', answerIsTrue: false })).toBe('False');
  });

  it('shows the identification answer', () => {
    expect(describeCardAnswer(identification('i', 1))).toBe('Answer i');
  });

  it('shows the essay guide, or says there is none', () => {
    expect(describeCardAnswer({ ...base('e', 1), type: 'essay', answerGuide: '  Mention the cause.  ', lines: 5 })).toBe('Mention the cause.');
    expect(describeCardAnswer({ ...base('e', 1), type: 'essay', answerGuide: '   ', lines: 5 })).toBe(NO_GUIDE_TEXT);
    expect(describeCardAnswer({ ...base('e', 1), type: 'essay', answerGuide: null, lines: 5 })).toBe(NO_GUIDE_TEXT);
  });
});

describe('words', () => {
  it('names each type for the card and for a screen reader', () => {
    expect(describeCardType('multiple')).toEqual({ label: 'MULTIPLE CHOICE', spoken: 'multiple choice' });
    expect(describeCardType('truefalse').label).toBe('TRUE OR FALSE');
  });

  it('says "1 card" and "n cards"', () => {
    expect(pluralCards(1)).toBe('1 card');
    expect(pluralCards(0)).toBe('0 cards');
    expect(pluralCards(24)).toBe('24 cards');
  });
});

describe('resolveSwipe', () => {
  it('marks known past a quarter of the width to the right, and still learning to the left', () => {
    expect(resolveSwipe(120, 0, 400)).toBe('known');
    expect(resolveSwipe(-120, 0, 400)).toBe('learning');
  });

  it('does nothing for a short, slow drag', () => {
    expect(resolveSwipe(60, 100, 400)).toBeNull();
    expect(resolveSwipe(-100, 0, 400)).toBeNull();
  });

  it('counts a quick flick even when short, and follows its direction', () => {
    expect(resolveSwipe(30, 1200, 400)).toBe('known');
    expect(resolveSwipe(-30, -1200, 400)).toBe('learning');
    expect(resolveSwipe(150, -1200, 400)).toBe('learning');
  });
});
