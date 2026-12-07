import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color } from '@/theme/theme';
import { ACTIVE_THEME } from '@/theme/seasons';
import { SeasonBand } from './SeasonBand';

/**
 * What a seasonal tab header draws behind its content: the header colour carried
 * up under the status bar, and the band. The first child of the header, so its
 * own content paints over it. Nothing for the classic book, whose header is white
 * on a white page.
 */
export function SeasonHeaderBackdrop({ tall = false, clearRight = false }: { tall?: boolean; clearRight?: boolean }) {
  const { top } = useSafeAreaInsets();
  if (ACTIVE_THEME === 'classic') return null;
  return (
    <>
      <View pointerEvents="none" style={[styles.statusStrip, { top: -top, height: top }]} />
      <SeasonBand tall={tall} clearRight={clearRight} />
    </>
  );
}

const styles = StyleSheet.create({
  statusStrip: { position: 'absolute', left: 0, right: 0, backgroundColor: color.headerBg },
});
