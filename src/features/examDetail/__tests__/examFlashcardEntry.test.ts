import { describe, expect, it } from 'vitest';
import type { FooterAction } from '../examDetailView';
import { decideFlashcardEntry } from '../examFlashcardEntry';

const FOOTERS: Record<string, FooterAction> = {
  start: { kind: 'start', attemptId: 'a', itemCount: 30 },
  startNow: { kind: 'startNow', attemptId: 'a' },
  continue: { kind: 'continue', attemptId: 'a', questionNumber: 3, itemCount: 30 },
  retake: { kind: 'retake', sourceAttemptId: 'a', itemCount: 30, costUnits: 30 },
  none: { kind: 'none' },
};

describe('decideFlashcardEntry (AC1 to AC4)', () => {
  it.each(['start', 'startNow'])('footer %s with a topic of 24 questions: offers the topic\'s deck', (kind) => {
    expect(decideFlashcardEntry(FOOTERS[kind], 't', 24)).toEqual({ topicId: 't', cardCount: 24 });
  });

  it('a topic with one question still offers it', () => {
    expect(decideFlashcardEntry(FOOTERS.start, 't', 1)).toEqual({ topicId: 't', cardCount: 1 });
  });

  it.each(['continue', 'retake', 'none'])('footer %s: no entry, however many questions there are', (kind) => {
    expect(decideFlashcardEntry(FOOTERS[kind], 't', 24)).toBeNull();
  });

  it('no entry once the topic is deleted', () => {
    expect(decideFlashcardEntry(FOOTERS.start, null, 24)).toBeNull();
  });

  it('no entry for a topic with 0 questions, or while the count is not read (null)', () => {
    expect(decideFlashcardEntry(FOOTERS.start, 't', 0)).toBeNull();
    expect(decideFlashcardEntry(FOOTERS.startNow, 't', null)).toBeNull();
  });
});
