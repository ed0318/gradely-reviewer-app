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
};

/** What is kept on the phone between launches. */
export type SavedTour = { auto: boolean; step: number };

export const IDLE: TourState = { running: false, auto: false, step: 0, mode: 'card' };

export type TourAction =
  | { type: 'restore'; saved: SavedTour | null }
  | { type: 'startAuto' }
  | { type: 'startManual'; step: number }
  | { type: 'begin' }
  | { type: 'next' }
  | { type: 'back' }
  | { type: 'goTo'; step: number }
  | { type: 'list' }
  | { type: 'showMe' }
  | { type: 'targetPressed' }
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
      return { running: true, auto: true, step, mode: step === 0 ? 'welcome' : 'card' };
    }
    case 'startAuto':
      return { running: true, auto: true, step: 0, mode: 'welcome' };
    case 'startManual':
      // `auto` is left as it is: Settings runs the tour, it does not turn it on.
      return { running: true, auto: state.auto, step: clampStep(Math.min(action.step, TOUR_LENGTH - 1)), mode: 'card' };
    case 'begin':
      return state.running ? { ...state, mode: 'card' } : state;
    case 'next': {
      if (!state.running) return state;
      const step = clampStep(state.step + 1);
      return { ...state, step, mode: step >= TOUR_LENGTH ? 'finished' : 'card' };
    }
    case 'back':
      return state.running ? { ...state, step: clampStep(state.step - 1), mode: 'card' } : state;
    case 'goTo':
      return state.running ? { ...state, step: clampStep(Math.min(action.step, TOUR_LENGTH - 1)), mode: 'card' } : state;
    case 'list':
      return state.running ? { ...state, mode: state.mode === 'list' ? 'card' : 'list' } : state;
    case 'showMe':
      return state.running && state.step < TOUR_LENGTH ? { ...state, mode: 'spotlight' } : state;
    case 'targetPressed':
      return state.running && state.mode === 'spotlight' ? { ...state, mode: 'handle' } : state;
    case 'minimize':
      return state.running ? { ...state, mode: 'handle' } : state;
    case 'expand':
      return state.running ? { ...state, mode: state.step >= TOUR_LENGTH ? 'finished' : 'card' } : state;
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
    return before.auto !== after.auto || before.step !== after.step ? { auto: true, step: after.step } : null;
  }
  return before.auto ? { auto: false, step: 0 } : null;
}
