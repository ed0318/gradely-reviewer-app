import { afterEach, describe, expect, it, vi } from 'vitest';

/** "Your tracks" pages: five to a page, Prev and Next between them; a new track takes the person to the last page. */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { useTrackPages, TRACK_PAGE_SIZE } = await import('../hooks/useTrackPages');

afterEach(() => cleanupHooks());

function open(initialCount: number, initialReady = true) {
  let count = initialCount;
  let isReady = initialReady;
  const rendered = renderHook(() => useTrackPages(count, isReady));
  return {
    rendered,
    get page() {
      return rendered.result;
    },
    set(next: { count?: number; isReady?: boolean }) {
      count = next.count ?? count;
      isReady = next.isReady ?? isReady;
      rendered.rerender();
    },
  };
}

describe('the pages', () => {
  it('are five tracks long', () => {
    expect(TRACK_PAGE_SIZE).toBe(5);
  });

  it('start on the first page: Prev is off, Next is on, and the range and its spoken form are given', () => {
    const screen = open(13);
    expect(screen.page).toMatchObject({ offset: 0, visibleCount: 5, isPaged: true, hasPrevious: false, hasNext: true, rangeText: '1–5 of 13', spokenRangeText: 'Tracks 1 to 5 of 13' });
  });

  it('go to a middle page with both ends on', () => {
    const screen = open(13);
    screen.page.goNext();
    expect(screen.page).toMatchObject({ offset: 5, visibleCount: 5, hasPrevious: true, hasNext: true, rangeText: '6–10 of 13', spokenRangeText: 'Tracks 6 to 10 of 13' });
  });

  it('end on a part page with Next off, and step back from it', () => {
    const screen = open(13);
    screen.page.goNext();
    screen.page.goNext();
    expect(screen.page).toMatchObject({ offset: 10, visibleCount: 3, hasPrevious: true, hasNext: false, rangeText: '11–13 of 13', spokenRangeText: 'Tracks 11 to 13 of 13' });
    screen.page.goPrevious();
    expect(screen.page.rangeText).toBe('6–10 of 13');
  });

  it('are one page, with no row to draw, for five tracks or fewer', () => {
    for (const count of [0, 1, 4, 5]) expect(open(count).page).toMatchObject({ isPaged: false, offset: 0, visibleCount: count, hasPrevious: false, hasNext: false });
    expect(open(6).page.isPaged).toBe(true);
  });

  it('say "0 of 0" for no tracks, never a range', () => {
    expect(open(0).page.rangeText).toBe('0 of 0');
  });

  it('stay on the first or last page when Prev or Next is pressed with nowhere to go', () => {
    const screen = open(8);
    screen.page.goPrevious();
    expect(screen.page.offset).toBe(0);
    screen.page.goNext();
    screen.page.goNext();
    screen.page.goNext();
    expect(screen.page).toMatchObject({ offset: 5, hasNext: false });
    screen.page.goPrevious();
    expect(screen.page.offset).toBe(0);
  });
});

describe('adding and removing', () => {
  it('takes the person to the last page, where the new track is, from any page', () => {
    const screen = open(13);
    screen.set({ count: 14 });
    expect(screen.page).toMatchObject({ offset: 10, visibleCount: 4, hasNext: false, rangeText: '11–14 of 14' });
  });

  it('starts a new page when the new track is the first of it', () => {
    const screen = open(10);
    screen.set({ count: 11 });
    expect(screen.page).toMatchObject({ offset: 10, visibleCount: 1, rangeText: '11–11 of 11' });
  });

  it('takes several songs added together to the last page', () => {
    const screen = open(3);
    screen.set({ count: 12 });
    expect(screen.page).toMatchObject({ offset: 10, visibleCount: 2 });
  });

  it('shows the row for the first time when the sixth track is added', () => {
    const screen = open(5);
    screen.set({ count: 6 });
    expect(screen.page).toMatchObject({ isPaged: true, offset: 5, visibleCount: 1 });
  });

  it('keeps the page when a track is removed and the page still has tracks', () => {
    const screen = open(13);
    screen.page.goNext();
    screen.set({ count: 12 });
    expect(screen.page).toMatchObject({ offset: 5, visibleCount: 5, rangeText: '6–10 of 12' });
  });

  it('steps back a page when removing the last track of the last page leaves it empty', () => {
    const screen = open(11);
    screen.page.goNext();
    screen.page.goNext();
    screen.set({ count: 10 });
    expect(screen.page).toMatchObject({ offset: 5, visibleCount: 5, hasNext: false, rangeText: '6–10 of 10' });
  });

  it('goes back to the only page, and hides the row, when the removal leaves five or fewer', () => {
    const screen = open(6);
    screen.page.goNext();
    screen.set({ count: 5 });
    expect(screen.page).toMatchObject({ isPaged: false, offset: 0, visibleCount: 5 });
  });
});

describe('opening', () => {
  it('treats the list read from the phone as the starting point on page 1, not as tracks added', () => {
    const screen = open(0, false);
    screen.set({ count: 13, isReady: true });
    expect(screen.page).toMatchObject({ offset: 0, rangeText: '1–5 of 13' });
  });

  it('starts on page 1 for a screen opened anew', () => {
    const first = open(13);
    first.page.goNext();
    cleanupHooks();
    expect(open(13).page.offset).toBe(0);
  });
});
