import React from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { SEASON_ART } from '@/theme/seasonArt';

/** The art is drawn 390 wide by 88 high. */
const ART_WIDTH = 390;
const ART_HEIGHT = 88;
/** The band's height wherever it is drawn. */
export const SEASON_BAND_HEIGHT = ART_HEIGHT;
/** Past this a stretched band looks wrong, so a wide tablet gets the header colour alone. */
const BAND_MAX_WINDOW = 480;

/** Whether this window draws the band: a seasonal build on a phone-width window. */
export function useSeasonBandShown(): boolean {
  const { width } = useWindowDimensions();
  return SEASON_ART !== null && width <= BAND_MAX_WINDOW;
}

/** The band without its gold rule along the bottom, for a header taller than the band. */
function withoutBottomRule(band: string): string {
  return band.replace(/<rect y="85"[^>]*\/>(?=<\/svg>\s*$)/, '');
}

/**
 * A tab header has the points balance and the person's picture on the right, so the three
 * hanging stars there (and the left one, as above) are left out and the buttons
 * sit on plain header colour. A back bar has no buttons on the right and keeps them.
 */
function withoutRightOrnaments(band: string): string {
  return band.replace(/<path d="M278 0V23"[\s\S]*?(?=<path d="M302 11\.5Q)/, '');
}

/**
 * Christmas's left-hand star hangs where a Back chevron, its label and the first
 * word of an eyebrow are, so it is left out: the header's own text must stay
 * readable. The art itself is untouched; this only drops that one drawing.
 */
function withoutLeftOrnament(band: string): string {
  return band.replace(/<path d="M22 8V19"[\s\S]*?(?=<path d="M302 11\.5Q)/, '');
}

/**
 * The season's strip across a header. It holds no controls: the
 * header's own content is drawn over it, and the art leaves the left and middle
 * quiet for the title. Nothing for the classic book.
 *
 * Sits on the header's bottom edge, where the art's own gold rule meets the
 * header's border, and is clipped to the header so a window a little wider than
 * the art cannot push it past the edge above. `tall` is for a header taller than
 * the band: the band stays at the top, and the rule is left off so it does not
 * cut across the title (the header's own edge draws the gold line instead).
 */
export function SeasonBand({ tall = false, clearRight = false }: { tall?: boolean; clearRight?: boolean }) {
  const { width } = useWindowDimensions();
  const shown = useSeasonBandShown();
  if (!SEASON_ART || !shown) return null;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.clip, tall && styles.clipTall]}
    >
      <SvgXml xml={tall ? (clearRight ? TALL_RIGHT_CLEAR_BAND : TALL_BAND) : clearRight ? RIGHT_CLEAR_BAND : CLEAR_BAND} width={width} height={(width * ART_HEIGHT) / ART_WIDTH} />
    </View>
  );
}

const CLEAR_BAND = SEASON_ART ? withoutLeftOrnament(SEASON_ART.band) : '';
const RIGHT_CLEAR_BAND = SEASON_ART ? withoutRightOrnaments(SEASON_ART.band) : '';
const TALL_BAND = withoutBottomRule(CLEAR_BAND);
const TALL_RIGHT_CLEAR_BAND = withoutBottomRule(RIGHT_CLEAR_BAND);

const styles = StyleSheet.create({
  clipTall: { justifyContent: 'flex-start' },
  clip: { ...StyleSheet.absoluteFill, overflow: 'hidden', justifyContent: 'flex-end' },
});
