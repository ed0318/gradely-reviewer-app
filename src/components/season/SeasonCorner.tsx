import React from 'react';
import { StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { SEASON_ART } from '@/theme/seasonArt';

const CORNER_SIZE = 44;
/** Where it sits on the card it decorates: out past the top right corner. */
const CORNER_TOP = -10;
const CORNER_RIGHT = -6;

/**
 * How far the corner reaches into its card: the top 34pt by the right 38pt. A row
 * in that strip pads its right side by `right`, so the ornament covers padding
 * and never text, an icon or a control, at any font scale. The card also needs
 * 10pt or more clear above it.
 */
export const CORNER_KEEPOUT = { right: CORNER_SIZE + CORNER_RIGHT, top: CORNER_SIZE + CORNER_TOP } as const;

/**
 * Where the corner sits. `hanging` is out past a card's top right corner, which
 * needs the card not to clip. `inside-left` is mirrored into the top left corner and
 * `inside-right` is set in the top right, for a card that does clip (the class
 * average, the plan cards): the content in that corner pads `INSIDE_KEEPOUT`.
 */
export type CornerPlacement = 'hanging' | 'inside-left' | 'inside-right';

/** The width and height an inside corner covers. */
export const INSIDE_KEEPOUT = CORNER_SIZE;

/**
 * A season's ornament hung on a card's top right corner. The card must be
 * `position: 'relative'` (the default). Nothing for the classic book.
 */
export function SeasonCorner({ placement = 'hanging' }: { placement?: CornerPlacement }) {
  if (!SEASON_ART) return null;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={CORNER_STYLE[placement]}
    >
      <SvgXml xml={SEASON_ART.corner} width={CORNER_SIZE} height={CORNER_SIZE} />
    </View>
  );
}

const styles = StyleSheet.create({
  cornerInsideRight: { position: 'absolute', top: 0, right: 0, width: CORNER_SIZE, height: CORNER_SIZE },
  cornerInsideLeft: { position: 'absolute', top: 0, left: 0, width: CORNER_SIZE, height: CORNER_SIZE, transform: [{ scaleX: -1 }] },
  corner: { position: 'absolute', top: CORNER_TOP, right: CORNER_RIGHT, width: CORNER_SIZE, height: CORNER_SIZE },
});

const CORNER_STYLE = {
  hanging: styles.corner,
  'inside-left': styles.cornerInsideLeft,
  'inside-right': styles.cornerInsideRight,
} as const;
