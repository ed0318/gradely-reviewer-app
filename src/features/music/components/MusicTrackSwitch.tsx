import React from 'react';
import { StyleSheet, View } from 'react-native';
import { color } from '@/theme/theme';

type Props = {
  isOn: boolean;
};

/**
 * The small drawn switch on a track row. Drawing only: the row around it is the `switch` for touch and screen readers,
 * so this stays hidden from them. A drawn one, because the native iOS switch cannot be made smaller and sits off-centre in a tall row.
 * Off is an outlined track with a grey knob, on is a filled track with a white knob, so the state is not told by colour alone.
 */
export function MusicTrackSwitch({ isOn }: Props) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.track, isOn ? styles.trackOn : styles.trackOff]}>
      <View style={[styles.knob, isOn ? styles.knobOn : styles.knobOff]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { width: 32, height: 18, borderRadius: 9, borderWidth: 1.5, justifyContent: 'center', paddingHorizontal: 1.5 },
  trackOn: { backgroundColor: color.primary, borderColor: color.primary, alignItems: 'flex-end' },
  trackOff: { backgroundColor: color.surface, borderColor: color.fieldBorder, alignItems: 'flex-start' },
  knob: { borderRadius: 999 },
  knobOn: { width: 13, height: 13, backgroundColor: color.onPrimary },
  knobOff: { width: 9, height: 9, marginLeft: 1.5, backgroundColor: color.fieldBorder },
});
