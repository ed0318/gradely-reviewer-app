import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card } from '@/components/Card';
import { Divider } from '@/components/Divider';
import { Segmented } from '@/components/Segmented';
import { SettingsRows } from '@/features/account/components/settings/SettingsRows';
import type { RepeatMode } from '@/features/preferences/preferenceTypes';
import { color, font } from '@/theme/theme';
import { REPEAT_LABELS } from '../musicWording';

type Props = {
  isOn: boolean;
  isShuffleOn: boolean;
  repeat: RepeatMode;
  onToggleOn: (isOn: boolean) => void;
  onToggleShuffle: (isOn: boolean) => void;
  onChangeRepeat: (repeat: RepeatMode) => void;
};

const OPTIONS = (['off', 'all', 'one'] as const).map((key) => ({ key, label: REPEAT_LABELS[key], accessibilityLabel: `Repeat, ${REPEAT_LABELS[key]}` }));

/** Music during exams, Shuffle and Repeat in one Card. The switches stay usable while Music is off, so the list can be set up first. */
export function MusicPlaybackCard({ isOn, isShuffleOn, repeat, onToggleOn, onToggleShuffle, onChangeRepeat }: Props) {
  return (
    <Card style={styles.card}>
      <SettingsRows
        rows={[
          {
            icon: 'musicNote',
            label: 'Music during exams',
            hint: 'Plays only on the exam screen. You can turn it off for one exam from the music button.',
            switch: { isOn, onToggle: onToggleOn },
          },
          { icon: 'shuffle', label: 'Shuffle', hint: 'Plays your tracks in a random order.', switch: { isOn: isShuffleOn, onToggle: onToggleShuffle } },
        ]}
      />
      <Divider inset={49} />
      <View style={styles.repeat}>
        <Text style={styles.repeatTitle}>Repeat</Text>
        <Text style={styles.repeatHint}>What happens when a track ends.</Text>
        <View accessibilityRole="radiogroup" accessibilityLabel="Repeat">
          <Segmented options={OPTIONS} value={repeat} onChange={(key) => onChangeRepeat(key as RepeatMode)} wrapAtLargeText />
        </View>
      </View>
      <Divider />
      <Text style={styles.volume}>Use your phone's volume buttons to change the volume.</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 14 },
  repeat: { paddingHorizontal: 18, paddingVertical: 12, gap: 8 },
  repeatTitle: { fontFamily: font.rowTitle, fontSize: 14.5, color: color.ink },
  repeatHint: { fontFamily: font.rowSubtitle, fontSize: 12.5, color: color.inkMuted },
  volume: { fontFamily: font.rowSubtitle, fontSize: 12.5, color: color.inkMuted, paddingHorizontal: 18, paddingVertical: 12 },
});
