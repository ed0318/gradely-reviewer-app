import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { color, font, radius } from '@/theme/theme';
import { COLUMN_GUIDE, describeColumnGuide } from '../sheetGuideContent';

/** What each column takes, with an example value. Each column is read aloud as one line. */
export function ColumnGuideList() {
  return (
    <View style={styles.list}>
      {COLUMN_GUIDE.map((entry, index) => {
        const isRequired = entry.need === 'Required';
        return (
          <View
            key={entry.name}
            style={[styles.item, index < COLUMN_GUIDE.length - 1 && styles.rule]}
            accessible
            accessibilityLabel={describeColumnGuide(entry)}
          >
            <View style={styles.top}>
              <Text style={styles.name}>{entry.name}</Text>
              <View style={[styles.tag, isRequired && styles.tagRequired]}>
                <Text style={[styles.tagLabel, isRequired && styles.tagLabelRequired]}>{entry.need}</Text>
              </View>
            </View>
            <Text style={styles.what}>{entry.what}</Text>
            <Text style={styles.exampleLabel}>
              Example <Text style={styles.exampleValue}>{entry.example}</Text>
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { backgroundColor: color.surface, borderWidth: 1, borderColor: color.line, borderRadius: radius.card, paddingHorizontal: 14 },
  item: { paddingVertical: 12 },
  rule: { borderBottomWidth: 1, borderBottomColor: color.rule },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  name: { fontFamily: font.monoStrong, fontSize: 13, color: color.ink },
  tag: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, backgroundColor: color.rule },
  tagRequired: { backgroundColor: color.primaryTint },
  tagLabel: { fontFamily: font.eyebrow, fontSize: 10, letterSpacing: 0.4, color: color.inkMuted },
  tagLabelRequired: { color: color.primary },
  what: { fontFamily: font.uiRegular, fontSize: 12.5, lineHeight: 18, color: color.inkMuted, marginTop: 6 },
  exampleLabel: { fontFamily: font.eyebrow, fontSize: 10.5, letterSpacing: 0.6, color: color.inkMuted, marginTop: 6 },
  exampleValue: { fontFamily: font.mono, fontSize: 12, letterSpacing: 0, color: color.ink },
});
