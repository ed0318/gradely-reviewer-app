import React from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { AppIconTile } from '@/components/AppIconTile';
import { useOpenOnce } from '@/components/useOpenOnce';
import { TEMPLATE_BROWSE_WORDS } from '@/features/templates/templateBrowseWords';
import { useTakeTheTour } from '@/features/tour/hooks/useTakeTheTour';
import { TOUR_LENGTH, TOUR_MINUTES } from '@/features/tour/steps';
import { SettingsSection } from './SettingsSection';

const WORDS = TEMPLATE_BROWSE_WORDS.row;

/** gradely-app's From Gradely group: the brand tile, then Take the tour and the question templates to read. The written guide lives under Help and feedback. */
export function FromGradelySection() {
  const takeTheTour = useTakeTheTour();
  const openOnce = useOpenOnce();
  return (
    <SettingsSection
      leading={
        // Decoration: the group's name already says whose it is.
        <View style={styles.tile} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <AppIconTile size={32} />
        </View>
      }
      title="From Gradely"
      summary={WORDS.summary}
      rows={[
        { icon: 'tour', label: 'Take the tour', hint: `${TOUR_LENGTH} steps, about ${TOUR_MINUTES} minutes`, onPress: takeTheTour },
        { icon: 'subjects', label: WORDS.label, hint: WORDS.hint, onPress: () => openOnce(() => router.push('/settings/templates')) },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  tile: { width: 32, height: 32 },
});
