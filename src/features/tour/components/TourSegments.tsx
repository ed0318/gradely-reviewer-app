import React from 'react';
import { View } from 'react-native';
import { TOUR_LENGTH, TOUR_STEPS } from '../steps';
import { tourStyles as styles } from '../tourStyles';

/** One bar a step, read as one element: "Step 3 of 8". */
export function TourSegments({ index }: { index: number }) {
  return (
    <View style={styles.segments} accessible accessibilityLabel={`Step ${index + 1} of ${TOUR_LENGTH}`}>
      {TOUR_STEPS.map((step, position) => (
        <View key={step.title} style={[styles.segment, position <= index && styles.segmentOn]} />
      ))}
    </View>
  );
}
