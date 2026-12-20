/** Where one row sits in a list drawn as a single card (see `CardSlice`): the first rounds the top, the last the bottom. */
export type CardSlicePlace = { isFirst: boolean; isLast: boolean };

/**
 * The place of row `index` among `count` rows. While more rows are still to load (`hasMore`), the last loaded row does not close
 * the card, so it does not grow a bottom edge that the next page then has to take away.
 */
export function locateCardSlice(index: number, count: number, hasMore = false): CardSlicePlace {
  return { isFirst: index === 0, isLast: index === count - 1 && !hasMore };
}
