import React from 'react';
import { View } from 'react-native';
import { useTour } from './store';

/**
 * Holds the app under the tour. While the welcome card is up, a screen reader must not reach what is
 * underneath: iOS does this from the card's `accessibilityViewIsModal`, and Android needs the content hidden.
 * `isActive` is false when no tour can be showing (signed out), so nothing is hidden by a tour left in memory.
 */
export function TourUnderlay({ isActive, children }: { isActive: boolean; children: React.ReactNode }) {
  const tour = useTour();
  const isCovered = isActive && tour.running && tour.mode === 'welcome';
  return (
    <View style={{ flex: 1 }} importantForAccessibility={isCovered ? 'no-hide-descendants' : 'auto'}>
      {children}
    </View>
  );
}
