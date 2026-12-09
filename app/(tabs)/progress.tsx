import React from 'react';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { WeakSpotsView } from '@/features/progress/components/WeakSpotsView';

/**
 * Progress: Weak spots across all your exams (one scope, no switch and no picker). Scores for one exam live on that
 * exam's detail, on the Exams tab. Everything is read from the phone, so it works offline. Retakes live on Results.
 */
export default function ProgressScreen() {
  return (
    <Screen>
      <ScreenHeader eyebrow="PROGRESS" title="Weak spots" />
      <WeakSpotsView />
    </Screen>
  );
}
