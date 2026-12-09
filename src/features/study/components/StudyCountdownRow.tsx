import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { color, font } from '@/theme/theme';
import type { CountdownView } from '../studyCardView';

/** Row 1 of Home's Study goals card: the days left, and the exam date under it. */
export function StudyCountdownRow({ view }: { view: CountdownView }) {
  return (
    <View style={styles.row}>
      <View style={styles.icon}>
        <Icon name="event" size={18} color={color.primary} />
      </View>
      <View style={styles.words}>
        <Text style={styles.title}>{view.title}</Text>
        <Text style={styles.subtitle}>{view.subtitle}</Text>
        {view.carryOverText && <Text style={styles.subtitle}>{view.carryOverText}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: 18, paddingVertical: 12 },
  icon: { width: 32, height: 32, borderRadius: 8, backgroundColor: color.primaryTint, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1, minWidth: 0 },
  title: { fontFamily: font.title, fontSize: 20, color: color.ink },
  subtitle: { fontFamily: font.rowSubtitle, fontSize: 12.5, color: color.inkMuted, marginTop: 2 },
});
