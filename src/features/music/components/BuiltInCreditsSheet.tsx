import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import { Icon } from '@/components/Icon';
import { Sheet } from '@/components/Sheet';
import { useControlledSheet } from '@/components/useControlledSheet';
import { color, font } from '@/theme/theme';
import { BUILTIN_TRACKS } from '../builtinTracks';

/** "About the built-in tracks": each track's title, performer, source and license, as plain text. The credits come from the registry, so they cannot drift from the files. */
export function BuiltInCreditsSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { sheetRef, onOpenChange } = useControlledSheet(visible, onClose);
  const { bottom } = useSafeAreaInsets();
  return (
    <Sheet ref={sheetRef} onOpenChange={onOpenChange} isScrollable>
      <BottomSheetScrollView stickyHeaderIndices={[0]} contentContainerStyle={{ paddingBottom: 16 + bottom }} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title} accessibilityRole="header">
            About the built-in tracks
          </Text>
          <Pressable onPress={onClose} hitSlop={8} style={styles.close} accessibilityRole="button" accessibilityLabel="Close the track details">
            <Icon name="close" size={22} color={color.inkMuted} />
          </Pressable>
        </View>
        <View style={styles.body}>
          <Text style={styles.intro}>The built-in tracks are calm piano recordings that come with Gradely Reviewer. The title, performer, source and license of each one are listed below.</Text>
          {BUILTIN_TRACKS.map((track) => (
            <View key={track.id} style={styles.track} accessible accessibilityLabel={`${track.title}. Performed by ${track.performer}. Source: ${track.source}. License: ${track.license}`}>
              <Text style={styles.trackTitle}>{track.title}</Text>
              <Text style={styles.line}>Performed by {track.performer}</Text>
              <Text style={styles.line}>Source: {track.source}</Text>
              <Text style={styles.line}>License: {track.license}</Text>
            </View>
          ))}
        </View>
      </BottomSheetScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 20, paddingTop: 6, paddingBottom: 12, backgroundColor: color.sheet },
  title: { flex: 1, fontFamily: font.title, fontSize: 24, lineHeight: 29, color: color.ink },
  close: { width: 44, height: 44, marginRight: -10, alignItems: 'center', justifyContent: 'center' },
  body: { gap: 16, paddingHorizontal: 20 },
  intro: { fontFamily: font.uiRegular, fontSize: 14, lineHeight: 20, color: color.inkMuted },
  track: { gap: 2 },
  trackTitle: { fontFamily: font.rowTitle, fontSize: 14.5, color: color.ink },
  line: { fontFamily: font.rowSubtitle, fontSize: 12.5, color: color.inkMuted },
});
