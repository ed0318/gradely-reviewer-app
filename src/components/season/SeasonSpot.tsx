import React from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { SEASON_ART } from '@/theme/seasonArt';

/** The spot is drawn 180 by 140. */
export const SPOT_WIDTH = 180;
export const SPOT_HEIGHT = 140;

/**
 * The season's picture for a full-size empty state, in place of the round icon.
 * Decoration only: the title and subtitle under it say what is empty. Nothing for
 * the classic book. `width` scales it, keeping its proportions.
 */
export function SeasonSpot({ width = SPOT_WIDTH }: { width?: number }) {
  if (!SEASON_ART) return null;
  const height = (width * SPOT_HEIGHT) / SPOT_WIDTH;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width, height }}
    >
      <SvgXml xml={SEASON_ART.spot} width={width} height={height} />
    </View>
  );
}
