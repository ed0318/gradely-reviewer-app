import { router } from 'expo-router';
import type { TourStep } from './steps';

/** Show me / Open it: goes to the screen the step is about. */
export function openStepPlace(step: TourStep): void {
  router.navigate(step.place.href);
}
