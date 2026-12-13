import React from 'react';
import type { AdBonus } from '@/api/pointAds';
import { Sheet } from '@/components/Sheet';
import { useControlledSheet } from '@/components/useControlledSheet';
import { AdExplainerBody } from './AdExplainerBody';

type Props = {
  visible: boolean;
  unitsPerAd: number;
  adsPerWindow: number;
  windowHours: number;
  bonus: AdBonus | null;
  isOffline: boolean;
  onWatch: () => void;
  /** "Not now", dragging the sheet away or Android's back: nothing is stored. */
  onNotNow: () => void;
};

export function AdExplainerSheet({ visible, onNotNow, ...body }: Props) {
  const { sheetRef, onOpenChange } = useControlledSheet(visible, onNotNow);
  return (
    <Sheet ref={sheetRef} onOpenChange={onOpenChange}>
      <AdExplainerBody {...body} onNotNow={onNotNow} />
    </Sheet>
  );
}
