import React from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { EDUCATION_LEVELS, MAX_OTHER_LEVEL_LENGTH } from '@/api/educationLevel';
import { InfoNote } from '@/components/InfoNote';
import { LEVEL_LABELS } from '@/features/templates/templateWords';
import { ChoiceRow } from '@/features/preferences/components/ChoiceRow';
import { color } from '@/theme/theme';
import type { useOnboarding } from '../../hooks/useOnboarding';
import { onboardingStyles } from './onboardingStyles';

/** Setup step "What are you studying for?": one level, as single-choice rows; Other asks for a few words. Required, so there is no Skip. */
export function OnboardingLevelStep({ onboarding }: { onboarding: ReturnType<typeof useOnboarding> }) {
  return (
    <>
      <Text style={onboardingStyles.title} accessibilityRole="header">
        What are you studying for?
      </Text>
      <Text style={onboardingStyles.subtitle}>Pick one to continue. We use it to suggest ready-made topics for you.</Text>
      {/* The warning sits above the choices (Ed 18 Dec), so it is read before a level is picked. */}
      <View style={styles.warning}>
        <InfoNote text="Your level is saved to your account. Changing it later in Settings resets the app and costs 50 points." />
      </View>
      <View style={styles.list} accessibilityRole="radiogroup">
        {EDUCATION_LEVELS.map((key) => (
          <ChoiceRow key={key} label={LEVEL_LABELS[key]} isPicked={onboarding.educationLevel === key} onPick={() => onboarding.setEducationLevel(key)} />
        ))}
      </View>
      {onboarding.educationLevel === 'other' && (
        <View style={onboardingStyles.spacedTop}>
          <Text style={onboardingStyles.label}>WHAT ARE YOU REVIEWING FOR?</Text>
          <TextInput
            style={onboardingStyles.input}
            value={onboarding.levelOtherText}
            onChangeText={(text) => onboarding.setLevelOtherText(text.slice(0, MAX_OTHER_LEVEL_LENGTH))}
            placeholder="e.g. Civil service, TESDA, driving"
            placeholderTextColor={color.inkMuted}
            maxLength={MAX_OTHER_LEVEL_LENGTH}
            returnKeyType="done"
            accessibilityLabel="What are you reviewing for"
          />
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({ warning: { marginBottom: 14 }, list: { gap: 10 } });
