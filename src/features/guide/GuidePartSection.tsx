import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Eyebrow } from '@/components/Eyebrow';
import { space } from '@/theme/theme';
import { GuideStepCard } from './GuideStepCard';
import type { GuidePart } from './guideTypes';

/** One part of the guide: its eyebrow, then its cards, numbered on from the part before. */
export function GuidePartSection({ part, stepsBefore }: { part: GuidePart; stepsBefore: number }) {
  return (
    <View style={styles.part}>
      <Eyebrow label={part.label} />
      {part.steps.map((step, index) => (
        <GuideStepCard key={step.title} step={step} number={stepsBefore + index + 1} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // The cards already leave a gap under themselves; this tops it up to a section gap.
  part: { marginBottom: space.section - space.gap },
});
