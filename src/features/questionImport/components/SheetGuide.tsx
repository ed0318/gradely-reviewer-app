import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Eyebrow } from '@/components/Eyebrow';
import { color, font, space } from '@/theme/theme';
import { ColumnGuideList } from './ColumnGuideList';
import { SheetExampleGrid } from './SheetExampleGrid';

/** What the spreadsheet has to look like, shown rather than described: an example grid, then each column. */
export function SheetGuide() {
  return (
    <View style={styles.root}>
      <Eyebrow label="WHAT THE SHEET NEEDS" />
      <Text style={styles.intro}>Row 1 holds the headers below. Every row after it is one question. Only the first sheet is read.</Text>
      <SheetExampleGrid />
      <ColumnGuideList />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { marginTop: space.section },
  intro: { fontFamily: font.uiRegular, fontSize: 12.5, lineHeight: 18, color: color.inkMuted, marginBottom: 12 },
});
