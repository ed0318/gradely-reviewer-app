import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { color, font } from '@/theme/theme';

/** A step's to-do, numbered 1., 2., 3. in the mono face. */
export function GuideTodoList({ lines }: { lines: string[] }) {
  return (
    <>
      {lines.map((line, index) => (
        <View key={line} style={styles.line}>
          <Text style={styles.mark}>{index + 1}.</Text>
          <Text style={styles.text}>{line}</Text>
        </View>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', gap: 8 },
  mark: { fontFamily: font.mono, fontSize: 12, lineHeight: 20, color: color.inkMuted, minWidth: 16 },
  text: { flex: 1, fontFamily: font.uiRegular, fontSize: 13, lineHeight: 20, color: color.ink },
});
