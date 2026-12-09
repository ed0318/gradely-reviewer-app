import React from 'react';
import { View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { tourStyles as styles } from '../tourStyles';

/** The card's place: at the foot of the screen, above the tab bar on a tab. It scrolls inside 62% of the window. */
export function TourDock({ bottom, children }: { bottom: number; children: React.ReactNode }) {
  const { height } = useWindowDimensions();
  return (
    <Animated.View entering={FadeIn.duration(160)} style={[styles.dock, { bottom }]} pointerEvents="box-none">
      <View style={[styles.card, { maxHeight: height * 0.62 }]}>{children}</View>
    </Animated.View>
  );
}
