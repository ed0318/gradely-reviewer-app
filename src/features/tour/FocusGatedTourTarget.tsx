import React from 'react';
import type { LayoutChangeEvent, StyleProp, ViewStyle } from 'react-native';
import { useIsFocused } from 'expo-router';
import type { TargetId } from './steps';
import type { TourHitSlop } from './tourHitSlop';
import { TourTargetView } from './TourTargetView';

/** A target on a screen: it counts only while that screen is the one in front. */
export function FocusGatedTourTarget({
  id,
  children,
  style,
  onLayout,
  hitSlop,
  isEnabled,
}: {
  id: TargetId;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onLayout?: (event: LayoutChangeEvent) => void;
  hitSlop?: TourHitSlop;
  isEnabled: boolean;
}) {
  const isFocused = useIsFocused();
  return (
    <TourTargetView id={id} isFocused={isFocused && isEnabled} style={style} onLayout={onLayout} hitSlop={hitSlop}>
      {children}
    </TourTargetView>
  );
}
