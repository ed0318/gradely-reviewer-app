import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { NEXT_VIBRATION_HINT } from '@/features/preferences/nextVibrationHint';
import type { useOnboarding } from '../../hooks/useOnboarding';
import { onboardingStyles } from './onboardingStyles';

/** The Vibration switch in setup: starts Off, needs no permission, and is saved at Finish like the alert. */
export function OnboardingVibrationChoice({ onboarding }: { onboarding: ReturnType<typeof useOnboarding> }) {
  return (
    <>
      <View style={[onboardingStyles.switchHead, onboardingStyles.spacedTop]}>
        <Text style={onboardingStyles.label}>VIBRATION</Text>
        <Pressable
          onPress={onboarding.toggleVibration}
          hitSlop={10}
          accessibilityRole="switch"
          accessibilityLabel="Vibration"
          accessibilityState={{ checked: onboarding.isVibrationOn }}
          style={onboardingStyles.switchTouch}
        >
          <Text style={onboardingStyles.switchLabel}>{onboarding.isVibrationOn ? 'On' : 'Off'}</Text>
        </Pressable>
      </View>
      <View style={[onboardingStyles.card, onboardingStyles.cardPadded]}>
        <Text style={onboardingStyles.cardText}>{NEXT_VIBRATION_HINT}</Text>
      </View>
    </>
  );
}

