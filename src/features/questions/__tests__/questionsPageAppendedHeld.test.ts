import { describe, expect, it, vi } from 'vitest';
import { buildTopicRows, countsOf } from '@/features/topics/__tests__/questionFixtures';
import { describeFeedShape, pageAppendedToFeed } from '../cache';
import type { QuestionFeed } from '../queries';

const SIZES = { multiple: 3, truefalse: 2, identification: 2, essay: 1 };
const all = buildTopicRows(SIZES);
const feed: QuestionFeed = { rows: all.slice(0, 4), hasMore: true, counts: countsOf(SIZES), totalCount: all.length };

describe('pageAppendedToFeed', () => {
  it('hands the appended feed to the caller, so the hook holds it before the next commit', () => {
    const onAppended = vi.fn();
    const next = pageAppendedToFeed(describeFeedShape(feed), all.slice(4, 6), 2, onAppended)(feed, ['questions', 'list']);
    expect(onAppended).toHaveBeenCalledTimes(1);
    expect(onAppended).toHaveBeenCalledWith(next);
  });

  it('hands over nothing when the page no longer fits', () => {
    const onAppended = vi.fn();
    pageAppendedToFeed('another shape', all.slice(4, 6), 2, onAppended)(feed, ['questions', 'list']);
    expect(onAppended).not.toHaveBeenCalled();
  });
});
