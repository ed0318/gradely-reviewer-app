/** A moment as words, in the phone's own language and clock. Pure, so they are tested. */

function formatDay(moment: Date): string {
  return moment.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatTime(moment: Date): string {
  return moment.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

/** "Dec 8, 2026 · 9:41 AM". */
export function formatDateAndTime(epochMs: number): string {
  const moment = new Date(epochMs);
  return `${formatDay(moment)} · ${formatTime(moment)}`;
}

/** "Dec 8, 2026 at 9:41 AM": the same moment as a screen reader should say it. */
export function formatDateAndTimeSpoken(epochMs: number): string {
  const moment = new Date(epochMs);
  return `${formatDay(moment)} at ${formatTime(moment)}`;
}
