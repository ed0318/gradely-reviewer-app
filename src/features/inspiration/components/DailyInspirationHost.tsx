import React from 'react';
import { Modal } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useTour } from '@/features/tour/store';
import { useOtaReady } from '@/state/otaUpdates';
import { useDailyInspiration } from '../hooks/useDailyInspiration';
import { InspirationCard } from './InspirationCard';

/**
 * Mounted beside the tour for a signed-in person only (see `app/_layout.tsx`). Shows the day's card over the
 * first screen when `useDailyInspiration` decides to. The tour and the "update ready" restart modal both stay
 * on top of it: while either is up the card is hidden, and Android's back closes it like "Let's go".
 */
export function DailyInspirationHost() {
  const { card, dismiss, openSettings } = useDailyInspiration();
  const isTourRunning = useTour().running;
  const isUpdateReady = useOtaReady();
  if (!card) return null;

  return (
    <Modal visible={!isTourRunning && !isUpdateReady} animationType="fade" statusBarTranslucent onRequestClose={dismiss}>
      <SafeAreaProvider>
        <InspirationCard text={card.text} author={card.author} onContinue={dismiss} onOpenSettings={openSettings} />
      </SafeAreaProvider>
    </Modal>
  );
}
