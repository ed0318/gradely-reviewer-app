import { describe, expect, it } from 'vitest';
import { MOST_MISSED_PAGE_SIZE, TOPICS_PAGE_SIZE, TYPES_PAGE_SIZE, describePaging } from '@/lib/paging';

describe('paging inside the Weak spots folds', () => {
  it('uses three topics and five questions to a page', () => {
    expect([TOPICS_PAGE_SIZE, MOST_MISSED_PAGE_SIZE]).toEqual([3, 5]);
  });

  it('pages 23 questions as 1–5 of 23 up to the partial last page', () => {
    const first = describePaging(23, 0, MOST_MISSED_PAGE_SIZE);
    expect(first).toMatchObject({ pageCount: 5, offset: 0, rangeText: '1–5 of 23', hasPrevious: false, hasNext: true });
    const last = describePaging(23, 4, MOST_MISSED_PAGE_SIZE);
    expect(last).toMatchObject({ pageCount: 5, offset: 20, rangeText: '21–23 of 23', hasPrevious: true, hasNext: false });
  });

  it('ends a full last page without a spare empty page', () => {
    expect(describePaging(30, 9, TOPICS_PAGE_SIZE)).toMatchObject({ pageCount: 10, rangeText: '28–30 of 30', hasNext: false });
    expect(describePaging(6, 0, TOPICS_PAGE_SIZE).pageCount).toBe(2);
  });

  it('keeps a page index inside the pages that exist', () => {
    expect(describePaging(23, 99, MOST_MISSED_PAGE_SIZE).pageIndex).toBe(4);
    expect(describePaging(23, -3, MOST_MISSED_PAGE_SIZE).pageIndex).toBe(0);
  });

  it('is one page, with nothing to turn to, when the list is empty or fits', () => {
    expect(describePaging(0, 0, TOPICS_PAGE_SIZE)).toMatchObject({ pageCount: 1, hasPrevious: false, hasNext: false, rangeText: '0 of 0' });
    expect(describePaging(3, 0, TOPICS_PAGE_SIZE)).toMatchObject({ pageCount: 1, hasNext: false });
    expect(describePaging(4, 0, TYPES_PAGE_SIZE).pageCount).toBe(1);
  });
});
