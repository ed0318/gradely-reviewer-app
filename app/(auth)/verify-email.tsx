import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AuthScreen } from '@/components/AuthScreen';
import { BackBar } from '@/components/BackBar';
import { Button } from '@/components/Button';
import { FormMessage } from '@/components/FormMessage';
import { InfoNote } from '@/components/InfoNote';
import { ResendCodeRow } from '@/features/account/components/ResendCodeRow';
import { EMAIL_VERIFICATION_COPY as copy } from '@/features/account/emailVerificationCopy';
import { EMAIL_CODE_LENGTH, useEmailVerification } from '@/features/account/hooks/useEmailVerification';
import { CodeBoxes } from '@/features/handover/components/CodeBoxes';
import { useAccount } from '@/state/AccountProvider';
import { color, font } from '@/theme/theme';

/**
 * gradely-app's "Enter your code": where a new email account confirms its address, and where Log in lands when the
 * address was never confirmed (the server mailed a fresh code as it refused). Typing the code is what signs the
 * person in; the sign-in steps that follow are the same as any email log-in.
 */
export default function VerifyEmailScreen() {
  const router = useRouter();
  const { applySession } = useAccount();
  const { email = '', mode } = useLocalSearchParams<{ email?: string; mode?: string }>();
  const verification = useEmailVerification(email, (result) => applySession(result.session, result.user));

  return (
    <AuthScreen
      header={<BackBar label={mode === 'login' ? copy.backFromLogInLabel : copy.backFromSignUpLabel} />}
      footer={
        <>
          <Button label={copy.confirmLabel} onPress={verification.submit} isBusy={verification.isBusy} isDisabled={!verification.canSubmit} style={styles.primary} />
          <Button label={copy.backToLogInLabel} variant="quiet" onPress={() => router.replace('/sign-in')} />
        </>
      }
    >
      <Text style={styles.title} accessibilityRole="header">
        {copy.title}
      </Text>
      <Text style={styles.subtitle}>{copy.subtitle(email)}</Text>
      <View style={styles.code}>
        <CodeBoxes value={verification.code} length={EMAIL_CODE_LENGTH} onChangeText={verification.setCode} isEditable={!verification.isBusy && !verification.isResending} />
      </View>
      <FormMessage text={verification.errorMessage} />
      <View style={styles.note}>
        <InfoNote text={copy.spamNote} />
      </View>
      {verification.note && (
        <Text accessibilityLiveRegion="polite" style={styles.sentNote}>
          {verification.note}
        </Text>
      )}
      <ResendCodeRow onPress={verification.resend} isSending={verification.isResending} isDisabled={verification.isBusy} />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  primary: { minHeight: 54 },
  title: { fontFamily: font.title, fontSize: 32, letterSpacing: -0.6, color: color.ink },
  subtitle: { fontFamily: font.uiRegular, fontSize: 14, lineHeight: 21, color: color.inkMuted, marginTop: 10 },
  code: { marginTop: 16, marginBottom: 4 },
  note: { marginTop: 20 },
  sentNote: { fontFamily: font.uiRegular, fontSize: 12.5, lineHeight: 18, color: color.inkMuted, marginTop: 18 },
});
