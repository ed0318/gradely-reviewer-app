import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { isMockAdAvailable, setMockAdMode, useMockAdMode, type MockAdMode } from '@/api/mock/mockAdMode';
import { Segmented } from '@/components/Segmented';
import { color, font, radius } from '@/theme/theme';

const OPTIONS = [
  { key: 'plays', label: 'Plays' },
  { key: 'none', label: 'No ad ready' },
];

/** DEV ONLY: "Dummy ad: Plays / No ad ready" for the fake ad network. Draws nothing unless the dummy API is on in a development build. */
export function DevAdSwitch() {
  const mode = useMockAdMode();
  if (!isMockAdAvailable) return null;
  return (
    <View style={styles.root}>
      <Text style={styles.title}>Dummy ad</Text>
      <Text style={styles.sub}>What the fake ad network does when Earn points asks for an ad. Development builds only.</Text>
      <View style={styles.segmented}>
        <Segmented options={OPTIONS} value={mode} onChange={(key) => setMockAdMode(key as MockAdMode)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 2, padding: 14, marginTop: 16, borderRadius: radius.card, borderWidth: 1, borderStyle: 'dashed', borderColor: color.fieldBorder },
  title: { fontFamily: font.rowTitle, fontSize: 14, color: color.ink },
  sub: { fontFamily: font.uiRegular, fontSize: 12, color: color.inkMuted },
  segmented: { flexDirection: 'row', marginTop: 10 },
});
