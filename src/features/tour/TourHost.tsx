import React, { useEffect } from 'react';
import { useSignedInSession } from '@/state/AccountProvider';
import { isBlankPhone } from './isBlankPhone';
import { RunningTour } from './RunningTour';
import { restoreTour, useTour } from './store';

/**
 * Mounted beside the navigator for a signed-in person only (see `app/_layout.tsx`), so the tour never
 * shows on sign-in, setup, hand-over or the required update. It stays over whichever screen the tour
 * opened, and hides itself, keeping its place, on the exam and send screens.
 */
export function TourHost() {
  const { profile } = useSignedInSession();
  const tour = useTour();
  useEffect(() => {
    restoreTour(isBlankPhone);
  }, []);
  if (!tour.running) return null;
  return <RunningTour firstName={profile.firstName} />;
}
