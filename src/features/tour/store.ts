import { useSyncExternalStore } from 'react';
import { IDLE, toSave, tourReducer, type TourAction, type TourState } from './machine';
import { guardSavedTour } from './savedTourGuard';
import { TOUR_LENGTH, type TargetId, type TourProgress } from './steps';
import { deleteSavedTour, readSavedTour, writeSavedTour } from './tourFile';
import { logAction } from '@/devLog/actionLog';

/**
 * The tour's one copy of its state, for the host that draws it and the screens
 * that start it or hold what it points at.
 *
 * Kept on this phone only (`tour.json`, see `tourFile.ts`): it is about this
 * phone's app, not the account or the topics, so it is not backed up, not
 * restored onto another phone, and needs no change to the database.
 */

let state: TourState = IDLE;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

/** For a reader that picks one thing out of the state, so it renders only when that thing changes. */
export function subscribeTour(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function dispatchTour(action: TourAction) {
  const before = state;
  const after = tourReducer(before, action);
  if (after === before) return;
  state = after;
  // Restoring a saved tour at launch is not something the person did.
  if (action.type !== 'restore') logAction(`Tour › ${action.type}`, { step: after.step });
  // Taking the tour from Settings is a decision too: from then on this phone
  // does not open it by itself (`restoreTour`).
  const save = toSave(before, after) ?? (action.type === 'startManual' && !after.auto ? { auto: false, step: 0, length: TOUR_LENGTH } : null);
  if (save) void writeSavedTour(save);
  emit();
}

export function useTour(): TourState {
  return useSyncExternalStore(subscribeTour, () => state);
}

export const getTour = () => state;

/**
 * Called once the signed-in app is open (once per launch, and again after a hand-over).
 *
 * An automatic tour left part-way opens again where it was. And a phone that has never
 * decided about the tour (no file) opens it when the phone is still blank: a returning
 * account on a fresh or cleared phone, or a new owner after a hand-over, both skip setup.
 * A phone that holds topics never starts it by itself.
 */
let hasRestored = false;
export function restoreTour(isBlankPhone: () => Promise<boolean>, readProgress: () => Promise<TourProgress>) {
  if (hasRestored) return;
  hasRestored = true;
  void readSavedTour().then(async (saved) => {
    // A person who was past step 1, or who tapped Start tour on it, is not welcomed again, whatever step the guard puts them on (D11).
    if (saved) return dispatchTour({ type: 'restore', saved: await guardSavedTour(saved, readProgress), wasPartWay: saved.step > 0 || saved.welcomed === true });
    const isBlank = await isBlankPhone().catch(() => false);
    if (isBlank && !state.running) dispatchTour({ type: 'startAuto' });
  });
}

/**
 * Setup has just finished: the one thing, with a blank phone at launch, that turns the tour
 * on by itself. Only when this phone has no saved decision: a tester sent back through setup
 * who already skipped or finished the tour is not shown it again.
 */
export async function startTourOnFreshPhone(): Promise<void> {
  if ((await readSavedTour()) !== null || state.running) return;
  dispatchTour({ type: 'startAuto' });
}

/**
 * The phone now belongs to someone new (hand-over): their tour starts from nothing.
 * Signing out does not call this, so the same person signing back in keeps their decision.
 */
export async function forgetTourOnPhone(): Promise<void> {
  state = IDLE;
  hasRestored = false;
  emit();
  await deleteSavedTour();
}

/* --------------------------------------------------- what it points at */

export type Rect = { x: number; y: number; width: number; height: number };

const rects = new Map<TargetId, Rect>();
const rectListeners = new Set<() => void>();
let rectsVersion = 0;

/** A target on screen says where it is, in window coordinates. */
export function setTargetRect(id: TargetId, rect: Rect | null) {
  const had = rects.get(id);
  if (rect && had && had.x === rect.x && had.y === rect.y && had.width === rect.width && had.height === rect.height) return;
  if (rect) rects.set(id, rect);
  else if (had) rects.delete(id);
  else return;
  rectsVersion += 1;
  rectListeners.forEach((listener) => listener());
}

export function useTargetRect(id: TargetId | undefined): Rect | null {
  useSyncExternalStore(
    (listener) => {
      rectListeners.add(listener);
      return () => {
        rectListeners.delete(listener);
      };
    },
    () => rectsVersion,
  );
  return id ? (rects.get(id) ?? null) : null;
}

/* ----------------------------------------------------- the tab bar's top */

/** The tab bar says how tall it is, so the card sits above it on a tab. */
let tabBarHeight = 0;
const barListeners = new Set<() => void>();

export function setTabBarHeight(height: number) {
  if (Math.abs(height - tabBarHeight) < 0.5) return;
  tabBarHeight = height;
  barListeners.forEach((listener) => listener());
}

export const getTabBarHeight = () => tabBarHeight;

export function useTabBarHeight(): number {
  return useSyncExternalStore(
    (listener) => {
      barListeners.add(listener);
      return () => {
        barListeners.delete(listener);
      };
    },
    () => tabBarHeight,
  );
}

/* ------------------------------------------- the system bar at the bottom */

/** The bottom safe-area inset (gesture line, navigation bar), so a lit ring is scrolled clear of it. */
let bottomInset = 0;

export function setBottomInset(inset: number) {
  bottomInset = inset;
}

export const getBottomInset = () => bottomInset;

/* ----------------------------------------- the screen in front has laid out */

/**
 * The screen in front says it has laid out, so Show me's find time counts from there and not from the moment
 * the path changed: a screen that mounts slowly (the Points tab on its first visit) is not blamed for it.
 * Only noted while Show me is running; otherwise nothing is kept.
 */
let laidOutPathname: string | null = null;
const laidOutListeners = new Set<() => void>();

function subscribeLaidOut(listener: () => void) {
  laidOutListeners.add(listener);
  return () => {
    laidOutListeners.delete(listener);
  };
}

export function noteScreenLaidOut(pathname: string) {
  if (!state.running || state.mode !== 'spotlight' || laidOutPathname === pathname) return;
  laidOutPathname = pathname;
  laidOutListeners.forEach((listener) => listener());
}

export function clearScreenLaidOut() {
  laidOutPathname = null;
}

export function useHasScreenLaidOut(pathname: string): boolean {
  return useSyncExternalStore(subscribeLaidOut, () => laidOutPathname === pathname);
}
