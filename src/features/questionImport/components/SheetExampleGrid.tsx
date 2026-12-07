import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { color, font, radius } from '@/theme/theme';
import { EXAMPLE_GRID_LABEL, SAMPLE_HEADER, SAMPLE_ROWS, SAMPLE_WIDTHS } from '../sheetGuideContent';

/** The header row over real example rows, drawn like a spreadsheet. Read aloud as one sentence, not cell by cell. */
export function SheetExampleGrid() {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.scroll} nestedScrollEnabled>
      <View style={styles.grid} accessible accessibilityLabel={EXAMPLE_GRID_LABEL}>
        <View style={styles.row}>
          <Text style={styles.rowNumber}>1</Text>
          {SAMPLE_HEADER.map((header, column) => (
            <Text key={header} style={[styles.cell, styles.head, { width: SAMPLE_WIDTHS[column] }]} numberOfLines={1}>
              {header}
            </Text>
          ))}
        </View>
        {SAMPLE_ROWS.map((cells, rowIndex) => (
          <View key={cells[1]} style={styles.row}>
            <Text style={styles.rowNumber}>{rowIndex + 2}</Text>
            {cells.map((cell, column) => (
              <Text key={SAMPLE_HEADER[column]} style={[styles.cell, { width: SAMPLE_WIDTHS[column] }]} numberOfLines={1}>
                {cell}
              </Text>
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { marginBottom: 12, borderRadius: radius.field },
  grid: { backgroundColor: color.surface, borderWidth: 1, borderColor: color.line, borderRadius: radius.field, overflow: 'hidden', alignSelf: 'flex-start' },
  row: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: color.rule },
  rowNumber: {
    width: 28,
    textAlign: 'center',
    paddingVertical: 9,
    fontFamily: font.mono,
    fontSize: 10.5,
    color: color.inkMuted,
    backgroundColor: color.paper,
  },
  cell: {
    paddingVertical: 9,
    paddingHorizontal: 8,
    fontFamily: font.uiRegular,
    fontSize: 12,
    color: color.ink,
    borderLeftWidth: 1,
    borderLeftColor: color.rule,
  },
  head: { fontFamily: font.monoStrong, fontSize: 11.5, backgroundColor: color.primaryTint, color: color.primary },
});
