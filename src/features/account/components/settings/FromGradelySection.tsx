import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AppIconTile } from '@/components/AppIconTile';
import { GUIDE_STEP_COUNT } from '@/features/guide/guideParts';
import { useTakeTheTour } from '@/features/tour/hooks/useTakeTheTour';
import { TOUR_LENGTH, TOUR_MINUTES } from '@/features/tour/steps';
import { SettingsSection } from './SettingsSection';

/** gradely-app's From Gradely group: the brand tile, then Take the tour and How to use the Reviewer. */
export function FromGradelySection() {
  const router = useRouter();
  const takeTheTour = useTakeTheTour();
  return (
    <SettingsSection
      leading={
        // Decoration: the group's name already says whose it is.
        <View style={styles.tile} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <AppIconTile size={32} />
        </View>
      }
      title="From Gradely"
      summary="Tour and guide"
      rows={[
        { icon: 'tour', label: 'Take the tour', hint: `${TOUR_LENGTH} steps, about ${TOUR_MINUTES} minutes`, onPress: takeTheTour },
        { icon: 'guide', label: 'How to use the Reviewer', hint: `${GUIDE_STEP_COUNT} steps, by part`, onPress: () => router.push('/settings/guide') },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  tile: { width: 32, height: 32 },
});
