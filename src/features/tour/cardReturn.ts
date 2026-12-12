import { isTabPath } from './tourScreens';
import type { StepPlace } from './steps';

/** Where the person was when the tour went aside, and whether they have left it since. */
export type ReturnWatch = { tappedAt: string; hasLeft: boolean };

/**
 * D18, one pathname at a time. The card comes back the first time the person, having left the screen they
 * tapped on, lands on the step's own screen or on any tab. Going "back to the tabs" is the natural end of a task.
 */
export function watchReturn(watch: ReturnWatch | null, pathname: string, place: StepPlace): { watch: ReturnWatch; isDue: boolean } {
  const next: ReturnWatch = watch ? { ...watch } : { tappedAt: pathname, hasLeft: false };
  if (pathname !== next.tappedAt) next.hasLeft = true;
  return { watch: next, isDue: next.hasLeft && (isTabPath(pathname) || pathname === place) };
}
