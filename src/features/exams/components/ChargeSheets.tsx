import React, { useCallback, useEffect, useRef } from 'react';
import { router } from 'expo-router';
import { NoticeModal } from '@/components/NoticeModal';
import { Sheet, type SheetHandle } from '@/components/Sheet';
import { isEarnPointsOn } from '@/features/points/earnPointsSwitch';
import { usePoints } from '@/state/PointsProvider';
import type { useChargeFlow } from '../hooks/useChargeFlow';
import { NotEnoughPointsSheet } from './NotEnoughPointsSheet';
import { OfflineChargeSheet } from './OfflineChargeSheet';

type Props = {
  flow: ReturnType<typeof useChargeFlow>;
  /** "Keep reviewing offline", or the sheet swiped away: the attempt stays saved and is settled later. */
  onKeepOffline: () => void;
};

/** What the charge flow shows beyond "working": the two sheets (mockups 11 and 12) and a notice for a failure. */
export function ChargeSheets({ flow, onKeepOffline }: Props) {
  const { balanceUnits } = usePoints();
  const sheetRef = useRef<SheetHandle>(null);
  const { state, dismiss } = flow;
  const kind = state.kind;
  const isSheetKind = kind === 'insufficient' || kind === 'below_zero' || kind === 'offline';
  const wasKindRef = useRef<typeof kind>('idle');

  useEffect(() => {
    if (isSheetKind) sheetRef.current?.expand();
    else sheetRef.current?.close();
  }, [isSheetKind]);

  // Dragging the sheet away is the same as its quiet button.
  const handleOpenChange = useCallback(
    (isOpen: boolean) => {
      if (isOpen) {
        wasKindRef.current = kind;
        return;
      }
      if (wasKindRef.current === 'offline' && kind === 'offline') onKeepOffline();
      else if (kind === 'insufficient' || kind === 'below_zero') dismiss();
    },
    [kind, dismiss, onKeepOffline],
  );

  // Straight to the screen that adds points; Back returns to the exam being made, form kept.
  const buyPoints = useCallback(() => {
    dismiss();
    router.push('/points/buy');
  }, [dismiss]);
  const earnPoints = useCallback(() => {
    dismiss();
    router.push('/points/earn');
  }, [dismiss]);
  const onEarnPoints = isEarnPointsOn ? earnPoints : undefined;

  return (
    <>
      <Sheet ref={sheetRef} onOpenChange={handleOpenChange}>
        {state.kind === 'insufficient' && <NotEnoughPointsSheet need={{ itemCount: state.itemCount, neededUnits: state.neededUnits }} balanceUnits={balanceUnits} onBuyPoints={buyPoints} onEarnPoints={onEarnPoints} />}
        {state.kind === 'below_zero' && <NotEnoughPointsSheet need={null} balanceUnits={balanceUnits} onBuyPoints={buyPoints} onEarnPoints={onEarnPoints} />}
        {state.kind === 'offline' && <OfflineChargeSheet reason={state.reason} isRetrying={state.isRetrying} onTryAgain={() => void flow.retry()} onKeepOffline={onKeepOffline} />}
      </Sheet>
      <NoticeModal
        visible={state.kind === 'failed'}
        icon="error"
        tone="danger"
        title={state.kind === 'failed' ? state.title : ''}
        body={state.kind === 'failed' ? state.message : ''}
        actionLabel="Got it"
        onAction={dismiss}
      />
    </>
  );
}
