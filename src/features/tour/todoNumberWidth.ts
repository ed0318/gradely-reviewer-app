/** The to-do number column at normal text size: room for "1." to "4." in the mono-weight face. */
const BASE_WIDTH = 18;

/**
 * The column's width for the phone's text size: it grows with the text, so "1." never wraps and leaves its
 * full stop alone on the next line at 200 %, and it is never narrower than at normal size.
 */
export function todoNumberWidth(fontScale: number): number {
  return Math.ceil(BASE_WIDTH * Math.max(1, fontScale));
}
