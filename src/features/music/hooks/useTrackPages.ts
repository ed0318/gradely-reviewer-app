import { useCallback, useState } from 'react';
import { describePaging } from '@/lib/paging';

/** The person's tracks to a page on Settings › Music. */
export const TRACK_PAGE_SIZE = 5;

type Page = { pageIndex: number; /** The list's length when last looked at; null until the list has been read. */ seen: number | null };

/**
 * Pages for "Your tracks": five to a page, Prev and Next between them. Only what is drawn is paged (the list itself is kept
 * in full), and it starts on page 1 when the screen is left and opened again. A track added (always last) takes the
 * person to the last page, where it is; a removal keeps the page, or steps back one when that page is left empty.
 *
 * @param totalCount how many tracks the person has.
 * @param isReady the list has been read from the phone: what it holds then is the starting point, not an addition.
 */
export function useTrackPages(totalCount: number, isReady: boolean) {
  const [page, setPage] = useState<Page>({ pageIndex: 0, seen: null });
  // Kept in step while drawing, not in an effect, so a new track is never drawn once without its page.
  if (isReady) {
    if (page.seen === null) setPage({ pageIndex: 0, seen: totalCount });
    else if (totalCount > page.seen) setPage({ pageIndex: describePaging(totalCount, Number.MAX_SAFE_INTEGER, TRACK_PAGE_SIZE).pageIndex, seen: totalCount });
    else if (totalCount < page.seen) setPage({ pageIndex: describePaging(totalCount, page.pageIndex, TRACK_PAGE_SIZE).pageIndex, seen: totalCount });
  }
  const paging = describePaging(totalCount, page.pageIndex, TRACK_PAGE_SIZE);
  const visibleCount = Math.max(0, Math.min(TRACK_PAGE_SIZE, totalCount - paging.offset));
  // A step is taken from the page as drawn and stays inside the pages there are.
  const goTo = useCallback((step: number) => setPage((current) => ({ ...current, pageIndex: describePaging(totalCount, describePaging(totalCount, current.pageIndex, TRACK_PAGE_SIZE).pageIndex + step, TRACK_PAGE_SIZE).pageIndex })), [totalCount]);
  const goPrevious = useCallback(() => goTo(-1), [goTo]);
  const goNext = useCallback(() => goTo(1), [goTo]);
  return {
    offset: paging.offset,
    visibleCount,
    /** More than one page: the Prev / Next row shows, and closes the card. */
    isPaged: paging.pageCount > 1,
    hasPrevious: paging.hasPrevious,
    hasNext: paging.hasNext,
    /** "1–5 of 13". */
    rangeText: paging.rangeText,
    /** "Tracks 1 to 5 of 13". */
    spokenRangeText: `Tracks ${paging.offset + 1} to ${paging.offset + visibleCount} of ${totalCount}`,
    goPrevious,
    goNext,
  };
}
