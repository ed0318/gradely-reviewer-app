import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { UNITS_PER_EXAM_ITEM, formatPointsWithUnit, pointWord } from '@/lib/pointUnits';
import { color, font, radius } from '@/theme/theme';
import { StepperField } from './StepperField';

type Props = {
  itemsText: string;
  pointsForItems: string;
  /** Null until a pack is chosen. */
  packPoints: number | null;
  itemsInPack: number;
  onChangeItemsText: (text: string) => void;
  onStep: (direction: 1 | -1) => void;
};

/** "What an exam costs": items typed or stepped, the points they use, and what the chosen pack is worth in items. */
export function ItemsCalculator({ itemsText, pointsForItems, packPoints, itemsInPack, onChangeItemsText, onStep }: Props) {
  // `pointsForItems` is text for display ("7.5", "1,520"); the word follows its amount.
  const unitWord = pointWord(Number(pointsForItems.replace(/,/g, '')));
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Text style={styles.heading} accessibilityRole="header">
          WHAT AN EXAM COSTS
        </Text>
        <Text style={styles.rate}>1 item = {formatPointsWithUnit(UNITS_PER_EXAM_ITEM)}</Text>
      </View>
      <View style={styles.body}>
        <StepperField
          value={itemsText}
          onChangeText={onChangeItemsText}
          onStep={onStep}
          fewerLabel="Fewer items"
          moreLabel="More items"
          inputLabel="Number of items"
          maxLength={3}
        />
        <Text style={styles.items}>items</Text>
        <Text style={styles.equals} accessibilityElementsHidden importantForAccessibility="no">
          =
        </Text>
        <View style={styles.result} accessibilityRole="text" accessibilityLiveRegion="polite" accessibilityLabel={`${pointsForItems} ${unitWord}`}>
          <Text style={styles.resultAmount}>{pointsForItems}</Text>
          <Text style={styles.resultUnit}>{` ${unitWord}`}</Text>
        </View>
      </View>
      {packPoints !== null && (
        <Text style={styles.packLine}>
          The {packPoints.toLocaleString('en-US')}-point pack = <Text style={styles.packItems}>{itemsInPack.toLocaleString('en-US')}</Text> items
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderColor: color.line, borderRadius: radius.card, overflow: 'hidden', backgroundColor: color.surface },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingVertical: 8, paddingHorizontal: 12, backgroundColor: color.paper },
  heading: { fontFamily: font.eyebrow, fontSize: 11, letterSpacing: 0.7, color: color.inkMuted },
  rate: { fontFamily: font.mono, fontSize: 11, color: color.inkMuted },
  body: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10, paddingVertical: 14, paddingHorizontal: 12 },
  items: { fontFamily: font.uiRegular, fontSize: 13, color: color.inkMuted },
  equals: { fontFamily: font.mono, fontSize: 18, color: color.inkMuted },
  result: { flexDirection: 'row', alignItems: 'baseline', marginLeft: 'auto', paddingVertical: 6, paddingHorizontal: 10, borderRadius: radius.field, backgroundColor: color.highlight },
  resultAmount: { fontFamily: font.monoStrong, fontSize: 20, color: color.ink },
  resultUnit: { fontFamily: font.uiRegular, fontSize: 12, color: color.ink },
  packLine: { paddingVertical: 10, paddingHorizontal: 12, borderTopWidth: 1, borderTopColor: color.rule, fontFamily: font.uiRegular, fontSize: 13, color: color.inkMuted },
  packItems: { fontFamily: font.monoStrong, color: color.ink },
});
