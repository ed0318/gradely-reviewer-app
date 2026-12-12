import React, { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Button } from '@/components/Button';
import { InfoNote } from '@/components/InfoNote';
import { color, font, radius, space } from '@/theme/theme';
import { describeSendable } from '../../hubView';
import { StepperField } from '../../components/StepperField';
import { WhyAdPointsSheet } from '../../components/WhyAdPointsSheet';
import { isEarnPointsOn } from '../../earnPointsSwitch';
import { BELOW_ZERO_SEND_REASON, isBalanceBelowZero } from '../../refundWords';
import { describeEmailError, describeFormBanner, describePointsError, describeUnsendableRule } from '../sendWords';
import { useFocusHeadingOnMount } from '../useFocusHeadingOnMount';
import type { SendState } from '../sendPointsState';
import type { SendableLoadStatus } from '../useSendableLoad';
import { SendField } from './SendField';
import { SendHowItWorks } from './SendHowItWorks';

type Props = {
  state: SendState;
  pointsText: string;
  maxPoints: number | null;
  sendableUnits: number | null;
  /** The balance the phone holds: below zero (after a refund) gives the reason Send is off. */
  balanceUnits: number | null;
  canContinue: boolean;
  /** How reading the sendable amount went, when the phone had none. */
  sendableStatus: SendableLoadStatus;
  onRetrySendable: () => void;
  onChangeEmail: (text: string) => void;
  onChangePointsText: (text: string) => void;
  onStepPoints: (direction: 1 | -1) => void;
  onBlurEmail: () => void;
  onBlurPoints: () => void;
  onContinue: () => void;
};

/** Step 1: who, and how many. Errors sit under the field they belong to; notes sit above Continue. */
export function SendFormStep({ state, pointsText, maxPoints, sendableUnits, balanceUnits, canContinue, sendableStatus, onRetrySendable, onChangeEmail, onChangePointsText, onStepPoints, onBlurEmail, onBlurPoints, onContinue }: Props) {
  const headingRef = useFocusHeadingOnMount();
  const pointsRef = useRef<TextInput>(null);
  const [isWhyOpen, setIsWhyOpen] = useState(false);
  const isChecking = state.step === 'checking';
  const hasNothingToSend = maxPoints === 0;
  const isLoadingAmount = maxPoints === null;
  const isLocked = isChecking || hasNothingToSend || isLoadingAmount;
  const emailError = describeEmailError(state.emailError);
  const isBelowZero = isBalanceBelowZero(balanceUnits);
  const pointsError = describePointsError(state.pointsError, maxPoints, isEarnPointsOn, isBelowZero);
  const banner = state.banner ? describeFormBanner(state.banner) : null;
  // Below zero the reason below replaces the "no points to send" line, so the screen says it once.
  const sendableLine = isBelowZero ? null : describeSendable(sendableUnits);

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={styles.flex} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Text ref={headingRef} style={styles.title} accessibilityRole="header">
          Send points
        </Text>
        <Text style={styles.intro}>Send points you bought to a friend or a fellow reviewee. They need a Gradely Reviewer account.</Text>
        {sendableLine ? (
          <Text style={styles.sendable} accessibilityLiveRegion="polite">
            {sendableLine}
          </Text>
        ) : sendableStatus === 'loading' ? (
          <View style={styles.skeleton} accessibilityLabel="Loading what you can send" />
        ) : null}
        {isLoadingAmount && sendableStatus === 'offline' && <InfoNote icon="wifi" text="Sending needs the internet. You are offline." />}
        {isLoadingAmount && sendableStatus === 'error' && <InfoNote icon="error" tone="danger" text="Something went wrong on our side. Try again in a minute." />}
        {isLoadingAmount && (sendableStatus === 'offline' || sendableStatus === 'error') && <Button label="Try again" variant="outline" onPress={onRetrySendable} />}
        {hasNothingToSend && (isBelowZero ? <InfoNote icon="error" tone="danger" text={BELOW_ZERO_SEND_REASON} /> : <InfoNote text={`Only points you buy can be sent. ${describeUnsendableRule()}`} />)}

        <SendField label="Their email" help="The email they use for Gradely Reviewer." error={emailError}>
          <TextInput
            value={state.email}
            onChangeText={onChangeEmail}
            onBlur={onBlurEmail}
            onSubmitEditing={() => pointsRef.current?.focus()}
            editable={!isLocked}
            placeholder="name@example.com"
            placeholderTextColor={color.inkMuted}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
            textContentType="emailAddress"
            returnKeyType="next"
            maxLength={254}
            accessibilityLabel="Their email"
            style={[styles.input, !!emailError && styles.inputError, isLocked && styles.dimmed]}
          />
        </SendField>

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
  title: { fontFamily: font.title, fontSize: 30, letterSpacing: -0.6, color: color.ink },
  intro: { fontFamily: font.uiRegular, fontSize: 14, lineHeight: 21, color: color.inkMuted },
  sendable: { fontFamily: font.uiRegular, fontSize: 14, color: color.inkMuted },
  skeleton: { height: 14, width: 180, borderRadius: radius.field, backgroundColor: color.rule },
  input: { height: 52, paddingHorizontal: 16, borderRadius: radius.field, borderWidth: 1, borderColor: color.fieldBorder, backgroundColor: color.surface, fontFamily: font.uiRegular, fontSize: 15, color: color.ink },
  inputError: { borderColor: color.rust, borderWidth: 1.5 },
  dimmed: { opacity: 0.5 },
  footer: { gap: 10, paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: 30 },
  button: { minHeight: 52 },
});
