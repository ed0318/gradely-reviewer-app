import { describe, expect, it, vi } from 'vitest';
import type { AttemptStatus } from '@/db/records';
import type { ExamListItem } from '@/db/repositories/exams';
import { describeExamCount, describeExamRow, describeNoSearchMatch, describeSegmentEmpty, formatDateMade } from '../examListText';
import { buildStatusSegmentOptions, shouldUseShortStatusLabels } from '../examStatusSegments';
import { manilaEpoch } from '@/lib/manilaDay';

vi.mock('@/layout/useLayout', () => ({ LARGE_TEXT: 1.3 }));

const MADE = manilaEpoch(2026, 12, 8, 10);
const exam = (latestStatus: AttemptStatus | null, extra: Partial<ExamListItem> = {}): ExamListItem => ({
  id: 'e',
  topicId: null,
  name: 'Numerical drill #5',
  itemCount: 30,
  shuffleQuestions: false,
  shuffleChoices: false,
  createdAt: MADE,
  attemptCount: 1,
  latestStatus,
  latestScore: null,
  latestTotalPoints: null,
  ...extra,
});

describe('formatDateMade', () => {
  it('always has the year', () => {
    expect(formatDateMade(MADE)).toBe('Dec 8, 2026');
    expect(formatDateMade(manilaEpoch(2025, 1, 1))).toBe('Jan 1, 2025');
  });
});

describe('describeExamCount', () => {
  it('says the exact number once everything is read, with 0, 1 and many', () => {
    expect(describeExamCount({ shown: 14, loaded: 14, isComplete: true, isNarrowed: false })).toEqual({ text: '14 exams', spoken: '14 exams' });
    expect(describeExamCount({ shown: 1, loaded: 1, isComplete: true, isNarrowed: false })).toEqual({ text: '1 exam', spoken: '1 exam' });
    expect(describeExamCount({ shown: 0, loaded: 0, isComplete: true, isNarrowed: false }).text).toBe('0 exams');
  });

  it('says "50+" while more pages are not read', () => {
    expect(describeExamCount({ shown: 50, loaded: 50, isComplete: false, isNarrowed: false })).toEqual({ text: '50+ exams', spoken: '50 or more exams' });
  });

  it('says "3 of 14" when narrowed, and "1 of 14"', () => {
    expect(describeExamCount({ shown: 3, loaded: 14, isComplete: true, isNarrowed: true })).toEqual({ text: '3 of 14 exams', spoken: '3 of 14 exams' });
    expect(describeExamCount({ shown: 1, loaded: 14, isComplete: true, isNarrowed: true }).text).toBe('1 of 14 exams');
    expect(describeExamCount({ shown: 0, loaded: 1, isComplete: true, isNarrowed: true }).text).toBe('0 of 1 exam');
  });

  it('does not say "14 of 14": a narrowing that keeps everything reads as the plain count', () => {
    expect(describeExamCount({ shown: 14, loaded: 14, isComplete: true, isNarrowed: true }).text).toBe('14 exams');
  });

  it('says "3 of 50+" while a narrowed view is still filling', () => {
    expect(describeExamCount({ shown: 3, loaded: 50, isComplete: false, isNarrowed: true })).toEqual({ text: '3 of 50+ exams', spoken: '3 of 50 or more exams' });
  });
});

describe('describeExamRow: every row of the status table', () => {
  it('finished: primary word, attempts and last score', () => {
    const row = describeExamRow(exam('finished', { attemptCount: 3, latestScore: 24, latestTotalPoints: 30 }), null);
    expect(row).toMatchObject({ statusWord: 'Finished', tone: 'primary', summary: '30 items · Made Dec 8, 2026', stateLine: '3 attempts · last 24/30' });
    expect(row.accessibilityLabel).toBe('Numerical drill #5, Finished, 30 items, made Dec 8, 2026. 3 attempts · last 24/30');
  });

  it('finished with one attempt says "1 attempt"; a half point shows', () => {
    expect(describeExamRow(exam('finished', { attemptCount: 1, latestScore: 7.5, latestTotalPoints: 10 }), null).stateLine).toBe('1 attempt · last 7.5/10');
  });

  it('in progress: clay word and the attempt number', () => {
    expect(describeExamRow(exam('in_progress', { attemptCount: 2 }), null)).toMatchObject({ statusWord: 'In progress', tone: 'clay', stateLine: 'Attempt 2 started' });
  });

  it('ready and no attempt: muted "Not started" and "Not taken yet"', () => {
    expect(describeExamRow(exam('ready'), null)).toMatchObject({ statusWord: 'Not started', tone: 'muted', stateLine: 'Not taken yet' });
    expect(describeExamRow(exam(null, { attemptCount: 0 }), null)).toMatchObject({ statusWord: 'Not started', stateLine: 'Not taken yet' });
  });

  it('scheduled points to the detail for the time', () => {
    expect(describeExamRow(exam('scheduled'), null)).toMatchObject({ statusWord: 'Scheduled', tone: 'clay', stateLine: 'Open to see the start time' });
  });

  it('charging says Waiting, and what for', () => {
    expect(describeExamRow(exam('charging'), null)).toMatchObject({ statusWord: 'Waiting', tone: 'clay', stateLine: 'Waiting for internet' });
  });

  it('says one item for a one-item exam', () => {
    expect(describeExamRow(exam('ready', { itemCount: 1 }), null).summary).toBe('1 item · Made Dec 8, 2026');
  });

  it('under Last taken, a taken exam shows "Taken" and its label says taken', () => {
    const taken = manilaEpoch(2026, 12, 20, 9);
    const row = describeExamRow(exam('finished', { attemptCount: 2, latestScore: 1, latestTotalPoints: 2 }), taken);
    expect(row.summary).toBe('30 items · Taken Dec 20, 2026');
    expect(row.accessibilityLabel).toBe('Numerical drill #5, Finished, 30 items, taken Dec 20, 2026. 2 attempts · last 1/2');
  });
});

describe('empty words', () => {
  it('has a title per segment with no search', () => {
    expect(describeSegmentEmpty('notStarted', '')).toEqual({ title: 'No exams to start', body: 'Try another filter, or show every exam.' });
    expect(describeSegmentEmpty('inProgress', '').title).toBe('No exams in progress');
    expect(describeSegmentEmpty('finished', '').title).toBe('No finished exams');
  });

  it('names the segment when a search is typed', () => {
    expect(describeSegmentEmpty('finished', 'alg')).toEqual({
      title: 'No matches in Finished',
      body: 'Nothing in this filter matches “alg”. Show all exams to search every one.',
    });
    expect(describeSegmentEmpty('notStarted', 'alg').title).toBe('No matches in Not started');
  });

  it('says what a search found nothing for', () => {
    expect(describeNoSearchMatch('xyz')).toBe('Nothing matches “xyz”.');
  });
});

describe('the four segments', () => {
  it('reads out the full names whichever set is drawn', () => {
    const short = buildStatusSegmentOptions(true);
    expect(short.map((option) => option.label)).toEqual(['All', 'To start', 'Started', 'Finished']);
    expect(short.map((option) => option.accessibilityLabel)).toEqual(['All', 'Not started', 'In progress', 'Finished']);
    expect(buildStatusSegmentOptions(false).map((option) => option.label)).toEqual(['All', 'Not started', 'In progress', 'Finished']);
  });

  it('keeps the full names on iOS at any text size', () => {
    expect(shouldUseShortStatusLabels({ platform: 'ios', windowWidth: 320, fontScale: 2, gutter: 20 })).toBe(false);
  });

  it('switches all four to the short set on a narrow Android, never a mix', () => {
    expect(shouldUseShortStatusLabels({ platform: 'android', windowWidth: 360, fontScale: 1.3, gutter: 20 })).toBe(true);
    expect(shouldUseShortStatusLabels({ platform: 'android', windowWidth: 360, fontScale: 1, gutter: 20 })).toBe(true);
  });

  it('keeps the full names on a roomy Android at normal text, and caps the scale at 1.3', () => {
    expect(shouldUseShortStatusLabels({ platform: 'android', windowWidth: 412, fontScale: 1, gutter: 20 })).toBe(false);
    expect(shouldUseShortStatusLabels({ platform: 'android', windowWidth: 412, fontScale: 1.3, gutter: 20 })).toBe(true);
  });

  it('keeps the full names past large text on both platforms, where the segments wrap into a 2 x 2 grid', () => {
    expect(shouldUseShortStatusLabels({ platform: 'android', windowWidth: 320, fontScale: 1.35, gutter: 20 })).toBe(false);
    expect(shouldUseShortStatusLabels({ platform: 'android', windowWidth: 412, fontScale: 2, gutter: 20 })).toBe(false);
    expect(shouldUseShortStatusLabels({ platform: 'android', windowWidth: 360, fontScale: 3, gutter: 20 })).toBe(false);
    expect(shouldUseShortStatusLabels({ platform: 'ios', windowWidth: 320, fontScale: 3, gutter: 20 })).toBe(false);
  });
});
