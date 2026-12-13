/** A topic card in Home's strip, as gradely-app draws it. */
export const STRIP_CARD_WIDTH = 148;
const CARD_GAP = 10;
/** How much of the third card must show, so the strip reads as scrollable. */
const PEEK = 24;

/**
 * The card width for a strip `availableWidth` wide: 148 where two cards and a sliver of the third already fit (most phones),
 * slimmer on a narrow one so the sliver is never hidden.
 */
export function findStripCardWidth(availableWidth: number): number {
  const fitsTwoAndPeek = Math.floor((availableWidth - CARD_GAP * 2 - PEEK) / 2);
  return Math.max(112, Math.min(STRIP_CARD_WIDTH, fitsTwoAndPeek));
}
