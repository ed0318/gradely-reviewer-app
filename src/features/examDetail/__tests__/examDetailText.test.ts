import { describe, expect, it } from 'vitest';
import { describeAttemptRow, describeExamFacts, describeFlashcardEntry, describeFooter, describeStatusCard, describeWaitingRetry } from '../examDetailText';
import { manilaEpoch } from '@/lib/manilaDay';

const DAY = manilaEpoch(2026, 12, 8, 10);

describe('exam facts', () => {
  it('says items and the made date with the year, and "1 item"', () => {
    expect(describeExamFacts(30, DAY)).toBe('30 items · Made Dec 8, 2026');
    expect(describeExamFacts(1, DAY)).toBe('1 item · Made Dec 8, 2026');
  });
});

describe('the status card words', () => {
  it('finished: score, percent, attempt and date, and a spoken label that says it opens the results', () => {
    expect(describeStatusCard({ kind: 'finished', attemptId: 'a', attemptNumber: 3, score: 24, totalPoints: 30, finishedAt: DAY })).toEqual({
      eyebrow: 'LAST ATTEMPT',
      main: '24/30 · 80%',
      sub: 'Attempt 3 · Dec 8, 2026',
      accessibilityLabel: 'Review attempt 3, 24 out of 30. Opens the results.',
    });
  });

  it('in progress: which question of how many', () => {
    expect(describeStatusCard({ kind: 'inProgress', questionNumber: 7, itemCount: 30, attemptNumber: 2 })).toEqual({ eyebrow: 'IN PROGRESS', main: 'Question 7 of 30', sub: 'Attempt 2' });
  });

  it('ready: the item count, in the singular too', () => {
    expect(describeStatusCard({ kind: 'ready', itemCount: 30 })).toEqual({ eyebrow: 'READY TO START', main: '30 items', sub: null });
    expect(describeStatusCard({ kind: 'ready', itemCount: 1 }).main).toBe('1 item');
  });

  it('scheduled: the start time and what Start now does', () => {
    const card = describeStatusCard({ kind: 'scheduled', scheduledAt: DAY });
    expect(card.eyebrow).toBe('SCHEDULED');
    expect(card.main).toContain('·');
    expect(card.sub).toBe('Start now to take it early.');
  });

  it('waiting: saved on this phone, and the two Try again words', () => {
    expect(describeStatusCard({ kind: 'charging' })).toEqual({ eyebrow: 'WAITING FOR INTERNET', main: 'This exam is saved on this phone.', sub: "Points are taken once, when the exam is made. The price follows the number of questions the topic has then." });
    expect(describeWaitingRetry(false)).toBe('Try again');
    expect(describeWaitingRetry(true)).toBe('Trying…');
  });
});

describe('the footer words', () => {
  it('Continue says where, Start says how many, Start now says it is early', () => {
    expect(describeFooter({ kind: 'continue', attemptId: 'a', questionNumber: 7, itemCount: 30 })).toEqual({ label: 'Continue', accessibilityLabel: 'Continue at question 7 of 30', price: null });
    expect(describeFooter({ kind: 'start', attemptId: 'a', itemCount: 30 })?.accessibilityLabel).toBe('Start, 30 items');
    expect(describeFooter({ kind: 'start', attemptId: 'a', itemCount: 1 })?.accessibilityLabel).toBe('Start, 1 item');
    expect(describeFooter({ kind: 'startNow', attemptId: 'a' })).toEqual({ label: 'Start now', accessibilityLabel: 'Start now. Takes the exam before its scheduled time.', price: null });
  });

  it('Retake carries the price, "point" only for exactly 1 point', () => {
    expect(describeFooter({ kind: 'retake', sourceAttemptId: 'a', itemCount: 30, costUnits: 30 })).toEqual({
      label: 'Retake',
      accessibilityLabel: 'Retake, 7.5 points. All 30 items again, in a new order.',
      price: '7.5 points',
    });
    expect(describeFooter({ kind: 'retake', sourceAttemptId: 'a', itemCount: 4, costUnits: 4 })?.price).toBe('1 point');
    expect(describeFooter({ kind: 'retake', sourceAttemptId: 'a', itemCount: 1, costUnits: 1 })?.price).toBe('0.25 points');
  });

  it('draws nothing for none', () => {
    expect(describeFooter({ kind: 'none' })).toBeNull();
  });
});

describe('an attempt row', () => {
  it('reads aloud as one sentence that says it opens the results', () => {
    const row = describeAttemptRow({ attemptId: 'a', attemptNumber: 3, finishedAt: DAY, score: 24, totalPoints: 30, elapsedSeconds: 754 });
    expect(row).toMatchObject({ date: 'Dec 8, 2026', score: '24/30', time: '12:34' });
    expect(row.accessibilityLabel).toBe('Attempt 3, Dec 8, 2026, score 24/30, time 12:34. Opens the results.');
  });
});

describe('the flashcards button words (T1 copy)', () => {
  it('says it is the topic\'s cards, with the count spoken and that it does not start the exam', () => {
    expect(describeFlashcardEntry({ topicId: 't', cardCount: 24 })).toEqual({
      label: "Study the topic's flashcards",
      accessibilityLabel: "Study the topic's flashcards, 24 cards. Does not start the exam.",
    });
  });

  it('says "1 card" for one', () => {
    expect(describeFlashcardEntry({ topicId: 't', cardCount: 1 }).accessibilityLabel).toBe("Study the topic's flashcards, 1 card. Does not start the exam.");
  });

  it('never mentions points, a price or "Review"', () => {
    const { label, accessibilityLabel } = describeFlashcardEntry({ topicId: 't', cardCount: 5 });
    expect(`${label} ${accessibilityLabel}`).not.toMatch(/point|₱|price|free|review/i);
  });
});
