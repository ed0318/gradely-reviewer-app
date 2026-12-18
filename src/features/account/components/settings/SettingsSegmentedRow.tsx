import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Icon, type IconName } from '@/components/Icon';
import { Segmented, type SegmentOption } from '@/components/Segmented';
import { color, font } from '@/theme/theme';

type Props = { icon: IconName; label: string; hint?: string; options: SegmentOption[]; value: string; onChange: (key: string) => void };

/** A settings row that is a choice: its words on top, the options as a segmented control below (the pattern of the music Repeat control). */
export function SettingsSegmentedRow({ icon, label, hint, options, value, onChange }: Props) {
  return (
    <View style={styles.row}>
      <View style={styles.head}>
        <Icon name={icon} size={19} color={color.inkMuted} />
        <View style={styles.words}>
          <Text style={styles.title}>{label}</Text>
          {hint ? <Text style={styles.hint}>{hint}</Text> : null}
        </View>
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel={label}>
        <Segmented options={options} value={value} onChange={onChange} wrapAtLargeText />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: 18, paddingVertical: 12, gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  words: { flex: 1, minWidth: 0 },
  title: { fontFamily: font.rowTitle, fontSize: 14.5, color: color.ink },
  hint: { fontFamily: font.rowSubtitle, fontSize: 12.5, color: color.inkMuted, marginTop: 2 },
});
