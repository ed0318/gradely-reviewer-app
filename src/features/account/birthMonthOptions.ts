import type { ComboOption } from '@/components/ComboBox';
import { manilaParts } from '@/lib/manilaDay';

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** How far back the Year list goes. The server accepts up to 120; nobody older needs a list that long to scroll. */
const YEARS_LISTED = 100;

/** Year, newest first, from this Manila year back. A future year is never offered. */
export function listBirthYearOptions(nowMs: number): ComboOption[] {
  const thisYear = manilaParts(nowMs).year;
  return Array.from({ length: YEARS_LISTED + 1 }, (_, index) => ({ id: String(thisYear - index), label: String(thisYear - index) }));
}

/**
 * The months to pick from. In this Manila year only the months up to this one are offered, so a future month cannot
 * be picked; with no year picked yet, every month shows and the year decides later.
 */
export function listBirthMonthOptions(selectedYear: number | null, nowMs: number): ComboOption[] {
  const now = manilaParts(nowMs);
  const count = selectedYear === now.year ? now.month : 12;
  return MONTH_NAMES.slice(0, count).map((label, index) => ({ id: String(index + 1), label }));
}
