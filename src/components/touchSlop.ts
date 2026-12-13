/**
 * How far each shared control's touch area reaches past its drawing. The control uses it as `hitSlop`, and a
 * tour wrapper around it passes the same, so the wrapper's bounds hold the whole touch area (a touch never
 * reaches outside its parent). One place, so the two cannot drift apart.
 */
export const PILL_HIT_SLOP = 6;
export const BACK_HIT_SLOP = 10;
export const BAR_ACTION_HIT_SLOP = 10;
export const ACCOUNT_HIT_SLOP = { top: 10, left: 10, right: 10, bottom: 4 };
/** The points pill and the bell in a tab's header: smaller than the picture beside them, with the touch area kept near 44pt. */
export const HEADER_PILL_HIT_SLOP = { top: 10, left: 8, right: 6, bottom: 6 };
