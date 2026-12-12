import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AppIconTile } from '@/components/AppIconTile';
import { SeasonSpot } from '@/components/season/SeasonSpot';
import { color, font } from '@/theme/theme';

/** gradely-app's centred tile and wordmark, with the tagline. The tile's sash says Reviewer. */
export function AuthBrandHeader() {
  return (
    <View style={styles.root}>
      {/* The season's picture, above the mark as in gradely-app. Nothing in the classic book. */}
      <SeasonSpot width={126} />
      <View style={styles.brandRow} accessible accessibilityRole="header" accessibilityLabel="Gradely Reviewer">
        <AppIconTile size={52} />
        <Text style={styles.brand}>Gradely</Text>
      </View>
      <Text style={styles.tagline}>Make your own reviewer. Take it again and again.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center' },
  brandRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14 },
  brand: { fontFamily: font.brand, fontSize: 34, lineHeight: 36, letterSpacing: -0.6, color: color.ink },
  tagline: { fontFamily: font.uiRegular, fontSize: 13.5, color: color.inkMuted, marginTop: 10, textAlign: 'center' },
});
