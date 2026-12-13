import React from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { PushedScreenHeader } from '@/components/PushedScreenHeader';
import { Screen } from '@/components/Screen';
import { GuidePartSection } from '@/features/guide/GuidePartSection';
import { GUIDE_FIRST_STEP_NUMBERS, GUIDE_PARTS, GUIDE_STEP_COUNT } from '@/features/guide/guideParts';
import { color, font, space } from '@/theme/theme';

/**
 * How to use the Reviewer: numbered steps in parts, each with a to-do and a link to the screen.
 * Static text, so it opens offline. Reached from Settings → Help and feedback.
 */
export default function GuideScreen() {
  return (
    <Screen>
      <PushedScreenHeader backLabel="Settings" eyebrow={`${GUIDE_STEP_COUNT} STEPS`} title="How to use the Reviewer" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {GUIDE_PARTS.map((part, index) => (
          <GuidePartSection key={part.label} part={part} stepsBefore={GUIDE_FIRST_STEP_NUMBERS[index]} />
        ))}
        <Text style={styles.footer}>Prefer to be shown? Settings → From Gradely → Take the tour.</Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.gutter, paddingBottom: 32 },
  footer: { textAlign: 'center', fontFamily: font.uiRegular, fontSize: 12, color: color.inkMuted, marginTop: 10, paddingHorizontal: 12 },
});
