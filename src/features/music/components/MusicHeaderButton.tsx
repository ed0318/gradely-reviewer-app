import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { color } from '@/theme/theme';
import { describeHeaderMusic, type HeaderMusicState } from '../musicWording';

/**
 * The music-note button in the exam header, left of Flag. The playing dot is a shape that is there or not, and the
 * spoken label says the state in words, so nothing depends on colour alone. Shown only while "Music during exams" is on.
 */
export function MusicHeaderButton({ state, onPress }: { state: HeaderMusicState; onPress: () => void }) {
  const isPlaying = state === 'playing';
  return (
    <Pressable onPress={onPress} style={styles.button} accessibilityRole="button" accessibilityLabel={describeHeaderMusic(state)} accessibilityHint="Opens the music controls">
      <View>
        <Icon name="musicNote" size={22} color={isPlaying ? color.headerInk : color.headerInkMuted} />
        {isPlaying ? <View style={styles.dot} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  // 8 pt with a 2 pt ring in the header's own surface colour.
  dot: { position: 'absolute', top: -3, right: -4, width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: color.headerBg, backgroundColor: color.headerInk },
});
