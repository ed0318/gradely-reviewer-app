import React from 'react';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { ChargeSheets } from '@/features/exams/components/ChargeSheets';
import { WeakSpotsView } from '@/features/progress/components/WeakSpotsView';
import { useWeakSpotRetake } from '@/features/progress/hooks/useWeakSpotRetake';

/**
 * Progress: Weak spots across all your exams (one scope, no switch and no picker). Scores for one exam live on that
 * exam's detail, on the Exams tab. Everything is read from the phone, so it works offline; only a retake needs the network.
 */
export default function ProgressScreen() {
  const weakSpotRetake = useWeakSpotRetake();
  return (
    <Screen>
      <ScreenHeader eyebrow="PROGRESS" title="Weak spots" />
      <WeakSpotsView busyKey={weakSpotRetake.busyKey} isRetakeBusy={weakSpotRetake.isRetakeBusy} onRetake={weakSpotRetake.retake} />
      <ChargeSheets flow={weakSpotRetake.flow} onKeepOffline={weakSpotRetake.flow.dismiss} />
    </Screen>
  );
}
