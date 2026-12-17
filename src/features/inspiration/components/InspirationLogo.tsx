import React from 'react';
import { View } from 'react-native';
import { AppIconTile } from '@/components/AppIconTile';

/** The app logo, small and never read out: the smallest thing on the screen. */
export function InspirationLogo({ size }: { size: number }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size }}>
      <AppIconTile size={size} />
    </View>
  );
}
