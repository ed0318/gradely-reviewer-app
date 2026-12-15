import { describe, expect, it } from 'vitest';
import { formatNoFinishedExamNote, readTopicParam, resolveTopicLink } from '../progressTopicLink';
import { ALL_TOPICS, type TopicFilterOptions } from '../weakSpotsTopicFilter';

const OPTIONS: TopicFilterOptions = { allCount: 3, topics: [{ topicId: 't1', title: 'Algebra', attemptCount: 3 }] };

describe('resolveTopicLink', () => {
  it('waits for the TOPIC menu', () => {
    expect(resolveTopicLink('t1', null)).toEqual({ kind: 'wait' });
  });

  it('chooses a topic that has a finished exam', () => {
    expect(resolveTopicLink('t1', OPTIONS)).toEqual({ kind: 'choose', topicId: 't1' });
  });

  it('stays on All topics for a topic with no finished exam, or one that is gone', () => {
    expect(resolveTopicLink('t9', OPTIONS)).toEqual({ kind: 'noFinishedExam', topicId: 't9' });
  });
});

describe('readTopicParam', () => {
  it('takes the first of a repeated param and ignores blanks and the All token', () => {
    expect(readTopicParam('t1')).toBe('t1');
    expect(readTopicParam(['t2', 't3'])).toBe('t2');
    expect(readTopicParam(undefined)).toBeNull();
    expect(readTopicParam('')).toBeNull();
    expect(readTopicParam(ALL_TOPICS)).toBeNull();
  });
});

describe('formatNoFinishedExamNote', () => {
  it('names the topic when it is known', () => {
    expect(formatNoFinishedExamNote('Algebra')).toBe('Algebra has no finished exam yet. Showing all topics.');
    expect(formatNoFinishedExamNote(null)).toBe('This topic has no finished exam yet. Showing all topics.');
  });
});
