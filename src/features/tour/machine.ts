import { TOUR_LENGTH } from './steps';

/**
 * The tour's state, and every way it moves: gradely-app's machine, unchanged
 * in its rules, so the two tours behave alike. Pure, so the rules can be
 * tested on their own:
 *
 *  - Only finishing setup turns `auto` on (`startAuto`).
 *  - Skip and finish turn it off, for good.
 *  - Take the tour in Settings runs the tour and leaves `auto` as it was (off).
 *  - While `auto` is on, the tour comes back at its step on the next launch;
 *    a tour started from Settings does not.
 */

export type TourMode =
  /** The first card after setup: Start tour or Skip tour. */
  | 'welcome'
  /** The step card, over the real screen. */
  | 'card'
  /** Every step, to jump to one. */
  | 'list'
  /** Show me: the screen dimmed but for the button to tap. */
  | 'spotlight'
  /** Out of the way while the person works: a small handle at the edge. */
  | 'handle'
  /** After the last step. */
  | 'finished';

export type TourState = {
  running: boolean;
  /** The tour opens by itself on launch. On after setup, off once skipped or finished. */
  auto: boolean;
  /** 0-based step. `TOUR_LENGTH` is the finished card. */
  step: number;
  mode: TourMode;
  /** Show me could not find its control on this screen: the card says so, until the person moves on. */
  missed: boolean;
  /** The handle comes from a tap on a final control, so it puts the card back on the person's next landing on the step's screen or a tab (D18). */
  returns: boolean;
};

/** What is kept on the phone between launches. */
export type SavedTour = {
  auto: boolean;
  step: number;
  length?: number;
  /** The welcome card was passed (Start tour). Step 1 alone cannot say it: a person on step 1 and one still welcomed both save step 0. */
  welcomed?: boolean;
};

export const IDLE: TourState = { running: false, auto: false, step: 0, mode: 'card', missed: false, returns: false };

/** A card or overlay for a step: nothing missed, nothing waiting to return. */
const shown = (state: TourState, step: number, mode: TourMode): TourState => ({ ...state, step, mode, missed: false, returns: false });

export type TourAction =
  /** `wasPartWay`: the file was saved past step 1, so the person has seen the welcome card; they resume on a step card even when the step is now the first. */
  | { type: 'restore'; saved: SavedTour | null; wasPartWay?: boolean }
  | { type: 'startAuto' }
  | { type: 'startManual'; step: number }
  | { type: 'begin' }
  | { type: 'next' }
  | { type: 'back' }
  | { type: 'goTo'; step: number }
  | { type: 'list' }
  | { type: 'showMe' }
  | { type: 'targetPressed' }
  | { type: 'targetMissing' }
  | { type: 'minimize' }
  | { type: 'expand' }
  | { type: 'skip' }
  | { type: 'finish' };

const clampStep = (n: number) => Math.max(0, Math.min(TOUR_LENGTH, Math.floor(n)));

export function tourReducer(state: TourState, action: TourAction): TourState {
  switch (action.type) {
    case 'restore': {
      // A tour that was running from Settings is not brought back: only one
      // that is still `auto` reopens, at the step it was on.
      if (state.running || !action.saved?.auto) return state;
      const step = clampStep(action.saved.step);
      if (step >= TOUR_LENGTH) return IDLE;
      return { ...IDLE, running: true, auto: true, step, mode: step === 0 && !action.wasPartWay ? 'welcome' : 'card' };
    }
    case 'startAuto':
      return { ...IDLE, running: true, auto: true, step: 0, mode: 'welcome' };
    case 'startManual':
      // `auto` is left as it is: Settings runs the tour, it does not turn it on.
      return shown({ ...IDLE, running: true, auto: state.auto }, clampStep(Math.min(action.step, TOUR_LENGTH - 1)), 'card');
    case 'begin':
      return state.running ? shown(state, state.step, 'card') : state;
    case 'next': {
      if (!state.running) return state;
      const step = clampStep(state.step + 1);
      return shown(state, step, step >= TOUR_LENGTH ? 'finished' : 'card');
    }
    case 'back':
      return state.running ? shown(state, clampStep(state.step - 1), 'card') : state;
    case 'goTo':
      return state.running ? shown(state, clampStep(Math.min(action.step, TOUR_LENGTH - 1)), 'card') : state;
    case 'list':
      return state.running ? { ...state, mode: state.mode === 'list' ? 'card' : 'list', missed: false } : state;
    case 'showMe':
      return state.running && state.step < TOUR_LENGTH ? shown(state, state.step, 'spotlight') : state;
    case 'targetPressed':
      // A final control (or a fallback) was tapped: out of the way so the person can work, and back on their next landing.
      return state.running && state.mode === 'spotlight' ? { ...state, mode: 'handle', missed: false, returns: true } : state;
    case 'targetMissing':
      // Nothing lit within the find time: the card comes back and says so (D17).
      return state.running && state.mode === 'spotlight' ? { ...state, mode: 'card', missed: true, returns: false } : state;
    case 'minimize':
      return state.running ? { ...state, mode: 'handle', returns: false } : state;
    case 'expand':
      return state.running ? shown(state, state.step, state.step >= TOUR_LENGTH ? 'finished' : 'card') : state;
    case 'skip':
    case 'finish':
      return { ...IDLE, auto: false };
  }
}

/** What to keep after a move, or null to leave the phone's copy as it is. */
export function toSave(before: TourState, after: TourState): SavedTour | null {
  // Only an automatic tour's place is worth keeping, and turning `auto` off is
  // always kept, so a skipped tour stays skipped.
  if (after.auto) {
    const hasLeftWelcome = before.mode === 'welcome' && after.mode !== 'welcome';
    if (before.auto === after.auto && before.step === after.step && !hasLeftWelcome) return null;
    // Past step 1 says it already; only a person still on step 1 needs the note.
    const needsNote = after.step === 0 && after.mode !== 'welcome';
    return needsNote ? { auto: true, step: 0, length: TOUR_LENGTH, welcomed: true } : { auto: true, step: after.step, length: TOUR_LENGTH };
  }
  return before.auto ? { auto: false, step: 0, length: TOUR_LENGTH } : null;
}
