import { describe, expect, it } from 'vitest';
import type { WeakSpotsTopicMenu } from '@/db/repositories/narrowReadRecords';
import { ALL_TOPICS, buildTopicOptions, describeChoice, isChoiceAvailable } from '../weakSpotsTopicFilter';

/** The menu's order and counts come from SQL (see weakSpotsNarrowReads.test.ts); these are the pure steps after it. */
const MENU: WeakSpotsTopicMenu = {
  allCount: 3,
  topics: [{ topicId: 't1', title: 'Geometry', attemptCount: 2, newestFinishedAt: 3 }],
};

describe('buildTopicOptions', () => {
  it('has only All topics, with 0, when nothing was finished', () => {
    expect(buildTopicOptions({ allCount: 0, topics: [] })).toEqual({ allCount: 0, topics: [] });
  });

  it('keeps the menu\'s count under All topics (deleted topics included) and its order, and drops the finish time', () => {
    const menu: WeakSpotsTopicMenu = {
      allCount: 9,
      topics: [
        { topicId: 'new', title: 'New', attemptCount: 1, newestFinishedAt: 9 },
        { topicId: 'old', title: 'Old', attemptCount: 2, newestFinishedAt: 2 },
      ],
    };
    expect(buildTopicOptions(menu)).toEqual({
      allCount: 9,
      topics: [
        { topicId: 'new', title: 'New', attemptCount: 1 },
        { topicId: 'old', title: 'Old', attemptCount: 2 },
      ],
    });
  });
});

describe('isChoiceAvailable and describeChoice', () => {
  const options = buildTopicOptions(MENU);

  it('keeps All topics available even with no attempts', () => {
    expect(isChoiceAvailable({ allCount: 0, topics: [] }, ALL_TOPICS)).toBe(true);
  });

  it('is available for a topic in the menu and not for one that is gone', () => {
    expect(isChoiceAvailable(options, 't1')).toBe(true);
    expect(isChoiceAvailable(options, 't9')).toBe(false);
  });

  it('says what a choice covers', () => {
    expect(describeChoice(options, ALL_TOPICS)).toEqual({ title: null, attemptCount: 3 });
    expect(describeChoice(options, 't1')).toEqual({ title: 'Geometry', attemptCount: 2 });
  });
});
