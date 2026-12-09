/** Ten attempts to a page of an exam's attempts table (Exam detail). */
export const ATTEMPTS_PAGE_SIZE = 10;

// Weak spots only: rows to a page inside each of its folds. Question types never has more than four, so it never pages.
export const TOPICS_PAGE_SIZE = 3;
export const TYPES_PAGE_SIZE = 5;
export const MOST_MISSED_PAGE_SIZE = 5;

export type PagingSummary = {
  /** The page shown, 0-based, kept inside what exists. */
  pageIndex: number;
  pageCount: number;
  /** Where the page starts, for `OFFSET`. */
  offset: number;
  hasPrevious: boolean;
  hasNext: boolean;
  /** "1–10 of 23", or "0 of 0" when there is nothing. */
  rangeText: string;
};

/** Page arithmetic for a table of `total` rows. A page past the end is pulled back to the last one. */
export function describePaging(total: number, requestedPageIndex: number, pageSize: number = ATTEMPTS_PAGE_SIZE): PagingSummary {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const pageIndex = Math.min(Math.max(0, requestedPageIndex), pageCount - 1);
  const offset = pageIndex * pageSize;
  const rangeText = total === 0 ? '0 of 0' : `${offset + 1}–${Math.min(total, offset + pageSize)} of ${total}`;
  return { pageIndex, pageCount, offset, hasPrevious: pageIndex > 0, hasNext: pageIndex < pageCount - 1, rangeText };
}

/** "Previous page, page 1 of 5", "Next page, page 2 of 5": the page the button goes to. With no page that way, just "Next page" (the button says it is dimmed). */
export function describePageStep(direction: 'previous' | 'next', paging: Pick<PagingSummary, 'pageIndex' | 'pageCount'>): string {
  const word = direction === 'next' ? 'Next page' : 'Previous page';
  const target = direction === 'next' ? paging.pageIndex + 2 : paging.pageIndex;
  return target < 1 || target > paging.pageCount ? word : `${word}, page ${target} of ${paging.pageCount}`;
}
