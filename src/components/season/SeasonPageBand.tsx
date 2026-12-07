import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color } from '@/theme/theme';
import { ACTIVE_THEME } from '@/theme/seasons';
import { SEASON_BAND_HEIGHT, SeasonBand } from './SeasonBand';
import { useHeaderStatusBar } from './useHeaderStatusBar';

/** The band's height, as a back bar draws it. */
export const SEASON_PAGE_BAND_HEIGHT = SEASON_BAND_HEIGHT;

/**
 * How far a full-page screen's content must start below the top inset to clear
 * the band: the band's height in a seasonal build, nothing in the classic book.
 */
export const SEASON_PAGE_BAND_CLEARANCE = ACTIVE_THEME === 'classic' ? 0 : SEASON_PAGE_BAND_HEIGHT;

/**
 * The season's header across the top of a screen that has no back bar (sign in,
 * the offline and update locks, the handover): the header colour under the
 * status bar, the band beneath it, and the header's gold edge. Drawn absolutely,
 * first in the screen, so the content paints over it. Nothing for the classic
 * book. Lay the content out from `SEASON_PAGE_BAND_CLEARANCE` below the inset.
 */
export function SeasonPageBand() {
  const { top } = useSafeAreaInsets();
  useHeaderStatusBar(ACTIVE_THEME !== 'classic');
  if (ACTIVE_THEME === 'classic') return null;
  return (
    <View pointerEvents="none" style={[styles.block, { height: top + SEASON_PAGE_BAND_HEIGHT }]}>
      <View style={[styles.band, { top }]}>
        <SeasonBand />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: color.headerBg, borderBottomWidth: 1, borderBottomColor: color.headerEdge },
  band: { position: 'absolute', left: 0, right: 0, height: SEASON_PAGE_BAND_HEIGHT },
});
