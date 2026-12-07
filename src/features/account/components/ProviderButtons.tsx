import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import { AppleWebButton } from '@/components/auth/AppleWebButton';
import { GoogleMark } from '@/components/BrandMark';
import { color, font, radius } from '@/theme/theme';
import type { SignInMethod } from '../hooks/useAuthForm';

type ProviderButtonsProps = {
  isAppleAvailable: boolean;
  isGoogleAvailable: boolean;
  busyMethod: SignInMethod | null;
  onApple: () => void;
  onAppleWeb: () => void;
  /** An Android Apple sign-in is being finished from the link back. */
  isAppleWebFinishing: boolean;
  onGoogle: () => void;
};

/**
 * As in gradely-app: "or", then Apple's own button above Google's at the same size (Apple's guidelines), and
 * Google's four-colour mark on white. On Android Apple's page opens in the browser, from a button below Google.
 */
export function ProviderButtons({ isAppleAvailable, isGoogleAvailable, busyMethod, onApple, onAppleWeb, isAppleWebFinishing, onGoogle }: ProviderButtonsProps) {
  if (!isAppleAvailable && !isGoogleAvailable) return null;
  const isBusy = busyMethod !== null;
  const hasAppleWeb = isAppleAvailable && Platform.OS === 'android';
  return (
    <>
      <View style={styles.dividerRow} accessible={false} importantForAccessibility="no-hide-descendants">
        <View style={styles.dividerLine} />
        <Text style={styles.dividerLabel}>or</Text>
        <View style={styles.dividerLine} />
      </View>
      <View style={styles.buttons}>
        {isAppleAvailable && Platform.OS === 'ios' && (
          // Apple's button has no disabled state, so the wrapper stands in for one.
          <View pointerEvents={isBusy ? 'none' : 'auto'} style={isBusy && styles.dimmed}>
            <AppleAuthentication.AppleAuthenticationButton
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
              buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
              cornerRadius={radius.field}
              style={styles.apple}
              onPress={onApple}
            />
          </View>
        )}
        {isGoogleAvailable && (
          <Pressable
            onPress={onGoogle}
            disabled={isBusy}
            accessibilityRole="button"
            accessibilityLabel="Continue with Google"
            accessibilityState={{ disabled: isBusy, busy: busyMethod === 'google' }}
            style={[styles.google, isBusy && styles.dimmed]}
          >
            <GoogleMark size={20} />
            <Text style={styles.googleLabel}>Continue with Google</Text>
          </Pressable>
        )}
        {hasAppleWeb && <AppleWebButton onPress={onAppleWeb} busy={isBusy} />}
      </View>
      {hasAppleWeb && (
        <Text style={styles.hint}>
          {isAppleWebFinishing ? 'Finishing your Apple sign-in…' : 'Used Apple on iPhone? Choose Continue with Apple to reach the same account.'}
        </Text>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 22 },
  dividerLine: { flex: 1, height: 1, backgroundColor: color.rule },
  dividerLabel: { fontFamily: font.uiRegular, fontSize: 12, color: color.inkMuted },
  buttons: { gap: 10 },
  apple: { width: '100%', height: 50 },
  google: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 50,
    borderRadius: radius.field,
    borderWidth: 1,
    borderColor: color.line,
    backgroundColor: color.surface,
  },
  // Matches the type iOS sets inside Apple's 50-pt button, so the sign-in choices read as equals.
  googleLabel: { fontFamily: font.ui, fontSize: 19, color: color.ink },
  hint: { textAlign: 'center', fontFamily: font.uiRegular, fontSize: 12, lineHeight: 17, color: color.inkMuted, marginTop: 12 },
  dimmed: { opacity: 0.45 },
});
