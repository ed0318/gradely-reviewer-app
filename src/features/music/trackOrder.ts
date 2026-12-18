import type { RepeatMode } from '@/features/preferences/preferenceTypes';

/**
 * Which track plays after which. `order` is the play order: a list of track indexes, every index once (the plain
 * list order, or a shuffle of it). `current` is a track index, not a place in `order`.
 */

/** The play order for `count` tracks. A shuffle keeps `firstIndex` (the track already playing) at the front when it is given. */
export function buildPlayOrder(count: number, isShuffleOn: boolean, random: () => number, firstIndex?: number): number[] {
  const order = Array.from({ length: Math.max(0, count) }, (_, index) => index);
  if (!isShuffleOn) return order;
  for (let place = order.length - 1; place > 0; place -= 1) {
    const other = Math.floor(random() * (place + 1));
    [order[place], order[other]] = [order[other], order[place]];
  }
  if (firstIndex !== undefined) {
    const at = order.indexOf(firstIndex);
    if (at > 0) [order[0], order[at]] = [order[at], order[0]];
  }
  return order;
}

function findPlace(current: number, order: readonly number[]): number {
  return order.indexOf(current);
}

/**
 * The track to play when `current` has ended, or null when playing stops. Repeat one plays the same track again,
 * repeat all wraps to the front of the order, repeat off stops after the last. When `current` is not in the order
 * (nothing has played yet) the answer is the front of the order.
 */
export function nextTrackIndex(current: number, count: number, repeat: RepeatMode, order: readonly number[]): number | null {
  if (count <= 0 || order.length === 0) return null;
  const place = findPlace(current, order);
  if (place === -1) return order[0];
  if (repeat === 'one') return current;
  if (place + 1 < order.length) return order[place + 1];
  return repeat === 'all' ? order[0] : null;
}

/** The track before `current`, wrapping to the last of the order. Null only when there are no tracks. */
export function previousTrackIndex(current: number, count: number, order: readonly number[]): number | null {
  if (count <= 0 || order.length === 0) return null;
  const place = findPlace(current, order);
  if (place === -1) return order[order.length - 1];
  return order[(place - 1 + order.length) % order.length];
}

/**
 * Like `nextTrackIndex`, but steps over tracks that cannot play (a failed file, a link while offline). A track that
 * cannot play never repeats, so repeat one falls back to repeat all for the steps after it. Null when nothing is left.
 */
export function nextPlayableIndex(
  current: number,
  count: number,
  repeat: RepeatMode,
  order: readonly number[],
  isSkipped: (index: number) => boolean,
): number | null {
  let from = current;
  let mode = repeat;
  for (let step = 0; step < count; step += 1) {
    const next = nextTrackIndex(from, count, mode, order);
    if (next === null) return null;
    if (!isSkipped(next)) return next;
    from = next;
    if (mode === 'one') mode = 'all';
  }
  return null;
}

/** `previousTrackIndex` that steps over tracks that cannot play. */
export function previousPlayableIndex(current: number, count: number, order: readonly number[], isSkipped: (index: number) => boolean): number | null {
  let from = current;
  for (let step = 0; step < count; step += 1) {
    const previous = previousTrackIndex(from, count, order);
    if (previous === null) return null;
    if (!isSkipped(previous)) return previous;
    from = previous;
  }
  return null;
}
