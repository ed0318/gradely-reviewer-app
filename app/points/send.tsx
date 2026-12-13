import React, { useCallback } from 'react';
import { router } from 'expo-router';
import { BackBar } from '@/components/BackBar';
import { PushedScreenHeader } from '@/components/PushedScreenHeader';
import { Screen } from '@/components/Screen';
import { SendConfirmStep } from '@/features/points/send/components/SendConfirmStep';
import { SendDoneStep } from '@/features/points/send/components/SendDoneStep';
import { SendFormStep } from '@/features/points/send/components/SendFormStep';
import { useSendPoints } from '@/features/points/send/useSendPoints';
import { useBackThroughSteps } from '@/state/useBackThroughSteps';
import { usePoints } from '@/state/PointsProvider';

/**
 * Send points: form → checking → confirm → sending → done, all on this one
 * route. The rules are in `sendPointsState.ts` and the requests in
 * `useSendPoints`; this picks the step and wires Back. Back leaves, steps back
 * to the form (Change) or cancels the check as the state allows, does nothing
 * while a send is in flight, and from Done goes to the Points screen, never to
 * confirm.
 */
function leave(isDone: boolean) {
  if (isDone) router.dismissTo('/points');
  else if (router.canGoBack()) router.back();
  else router.replace('/(tabs)');
}

export default function SendPointsScreen() {
  const send = useSendPoints();
  const { balanceUnits } = usePoints();
  const { state, backAction } = send;

  const goBack = useCallback(() => {
    if (backAction === 'cancel_check') send.cancelCheck();
    else if (backAction === 'change') send.change();
    else if (backAction === 'leave') leave(state.step === 'done');
  }, [backAction, send, state.step]);

  // Android's back follows the same rules on every step but the plain form, where leaving is the default.
  useBackThroughSteps(state.step !== 'form', goBack);

  const isInForm = state.step === 'form' || state.step === 'checking';
  return (
    <Screen>
      {isInForm ? (
        <PushedScreenHeader backLabel="Back" eyebrow="POINTS" title="Send points" onBack={goBack} isBackDisabled={backAction === 'none'} />
      ) : (
        <BackBar label="Back" onPress={goBack} isDisabled={backAction === 'none'} />
      )}
      {isInForm && (
        <SendFormStep
          state={state}
          pointsText={send.pointsText}
          maxPoints={send.maxPoints}
          balanceUnits={balanceUnits}
          canContinue={send.canContinue}
          sendableStatus={send.sendableStatus}
          onRetrySendable={() => void send.retrySendable()}
          onChangeRecipientId={send.changeRecipientId}
          onPasteRecipientId={send.pasteRecipientId}
          onChangePointsText={send.changePointsText}
          onStepPoints={send.stepPoints}
          onBlurRecipientId={send.blurRecipientId}
          onBlurPoints={send.blurPoints}
          onContinue={() => void send.check()}
        />
      )}
      {(state.step === 'confirm' || state.step === 'sending') && <SendConfirmStep state={state} onSend={() => void send.send()} onChange={send.change} />}
      {state.step === 'done' && <SendDoneStep state={state} />}
    </Screen>
  );
}
