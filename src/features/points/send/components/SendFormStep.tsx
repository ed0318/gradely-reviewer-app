import React, { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Button } from '@/components/Button';
import { InfoNote } from '@/components/InfoNote';
import { color, font, radius, space } from '@/theme/theme';
import { StepperField } from '../../components/StepperField';
import { WhyAdPointsSheet } from '../../components/WhyAdPointsSheet';
import { isEarnPointsOn } from '../../earnPointsSwitch';
import { BELOW_ZERO_SEND_REASON, isBalanceBelowZero } from '../../refundWords';
import { describeFormBanner, describePointsError, describeRecipientIdError, describeUnsendableRule } from '../sendWords';
import type { SendState } from '../sendPointsState';
import type { SendableLoadStatus } from '../useSendableLoad';
import { RecipientIdField } from './RecipientIdField';
import { SendField } from './SendField';
import { SendHowItWorks } from './SendHowItWorks';

type Props = {
  state: SendState;
  pointsText: string;
  maxPoints: number | null;
  /** The balance the phone holds: below zero (after a refund) gives the reason Send is off. */
  balanceUnits: number | null;
  canContinue: boolean;
  /** How reading the sendable amount went, when the phone had none. */
  sendableStatus: SendableLoadStatus;
  onRetrySendable: () => void;
  onChangeRecipientId: (text: string) => void;
  onPasteRecipientId: (text: string) => void;
  onChangePointsText: (text: string) => void;
  onStepPoints: (direction: 1 | -1) => void;
  onBlurRecipientId: () => void;
  onBlurPoints: () => void;
  onContinue: () => void;
};

/** Step 1: who, and how many. Errors sit under the field they belong to; notes sit above Continue. */
export function SendFormStep({ state, pointsText, maxPoints, balanceUnits, canContinue, sendableStatus, onRetrySendable, onChangeRecipientId, onPasteRecipientId, onChangePointsText, onStepPoints, onBlurRecipientId, onBlurPoints, onContinue }: Props) {
  const pointsRef = useRef<TextInput>(null);
  const [isWhyOpen, setIsWhyOpen] = useState(false);
  const isChecking = state.step === 'checking';
  const hasNothingToSend = maxPoints === 0;
  const isLoadingAmount = maxPoints === null;
  const isLocked = isChecking || hasNothingToSend || isLoadingAmount;
  const recipientIdError = describeRecipientIdError(state.recipientIdError);
  const isBelowZero = isBalanceBelowZero(balanceUnits);
  const pointsError = describePointsError(state.pointsError, maxPoints, isEarnPointsOn, isBelowZero);
  const banner = state.banner ? describeFormBanner(state.banner) : null;

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={styles.flex} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Text style={styles.intro}>Send points you bought to a friend or a fellow reviewee. They need a Gradely Reviewer account.</Text>
        {/* What can be sent is said once, as the points field's help line; only the wait for it shows here. */}
        {sendableStatus === 'loading' && maxPoints === null && <View style={styles.skeleton} accessibilityLabel="Loading what you can send" />}
        {isLoadingAmount && sendableStatus === 'offline' && <InfoNote icon="wifi" text="Sending needs the internet. You are offline." />}
        {isLoadingAmount && sendableStatus === 'error' && <InfoNote icon="error" tone="danger" text="Something went wrong on our side. Try again in a minute." />}
        {isLoadingAmount && (sendableStatus === 'offline' || sendableStatus === 'error') && <Button label="Try again" variant="outline" onPress={onRetrySendable} />}
        {hasNothingToSend && (isBelowZero ? <InfoNote icon="error" tone="danger" text={BELOW_ZERO_SEND_REASON} /> : <InfoNote text={`Only points you buy can be sent. ${describeUnsendableRule()}`} />)}

        <RecipientIdField
          value={state.recipientId}
          error={recipientIdError}
          isLocked={isLocked}
          onChangeText={onChangeRecipientId}
          onPasteText={onPasteRecipientId}
          onBlur={onBlurRecipientId}
          onSubmitEditing={() => pointsRef.current?.focus()}
        />

        <SendField label="Points to send" help={maxPoints === null ? undefined : `You can send up to ${maxPoints.toLocaleString('en-US')} ${maxPoints === 1 ? 'point' : 'points'}.`} error={pointsError}>
          <StepperField
            value={pointsText}
            onChangeText={onChangePointsText}
            onStep={onStepPoints}
            onBlur={onBlurPoints}
            fewerLabel="Send 1 point fewer"
            moreLabel="Send 1 point more"
            inputLabel="Points to send"
            maxLength={6}
            isDisabled={isLocked}
            hasError={!!pointsError}
          />
        </SendField>

        <SendHowItWorks onOpenWhy={() => setIsWhyOpen(true)} />
      </ScrollView>

      <View style={styles.footer}>
        {banner && <InfoNote icon={banner.icon} tone={banner.tone} text={banner.text} />}
        {hasNothingToSend ? (
          <Button label="Buy points" variant="outline" onPress={() => router.push('/points/buy')} style={styles.button} />
        ) : null}
        <Button
          label="Continue"
          accessibilityLabel={isChecking ? 'Checking' : 'Continue'}
          onPress={onContinue}
          isBusy={isChecking}
          isDisabled={!canContinue}
          style={styles.button}
        />
      </View>
      {isEarnPointsOn && <WhyAdPointsSheet visible={isWhyOpen} onClose={() => setIsWhyOpen(false)} />}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: space.gutter, paddingBottom: 16, gap: 16 },
  intro: { fontFamily: font.uiRegular, fontSize: 14, lineHeight: 21, color: color.inkMuted },
  skeleton: { height: 14, width: 180, borderRadius: radius.field, backgroundColor: color.rule },
  footer: { gap: 10, paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: space.footerBottom },
  button: { minHeight: 52 },
});
