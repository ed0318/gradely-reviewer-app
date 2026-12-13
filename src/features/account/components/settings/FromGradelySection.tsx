import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppIconTile } from '@/components/AppIconTile';
import { useTakeTheTour } from '@/features/tour/hooks/useTakeTheTour';
import { TOUR_LENGTH, TOUR_MINUTES } from '@/features/tour/steps';
import { SettingsSection } from './SettingsSection';

/** gradely-app's From Gradely group: the brand tile, then Take the tour. The written guide lives under Help and feedback. */
export function FromGradelySection() {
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
      summary="Take the tour"
      rows={[{ icon: 'tour', label: 'Take the tour', hint: `${TOUR_LENGTH} steps, about ${TOUR_MINUTES} minutes`, onPress: takeTheTour }]}
    />
  );
}

const styles = StyleSheet.create({
  tile: { width: 32, height: 32 },
});
