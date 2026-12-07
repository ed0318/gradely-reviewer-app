import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { PointPack } from '@/api/purchases';
import { Icon } from '@/components/Icon';
import { color, font, radius } from '@/theme/theme';
import { formatPesos } from '../pointCalculator';

type Props = { product: PointPack; isPicked: boolean; isBestValue: boolean; isDisabled: boolean; onPick: (storeProductId: string) => void };

/** One point pack as a radio row: "280 points  Best value" and its price from the server. */
export const PackOption = memo(function PackOption({ product, isPicked, isBestValue, isDisabled, onPick }: Props) {
  const price = formatPesos(product.priceCentavos);
  return (
    <Pressable
      onPress={() => onPick(product.storeProductId)}
      disabled={isDisabled}
      accessibilityRole="radio"
      accessibilityState={{ checked: isPicked, disabled: isDisabled }}
      accessibilityLabel={`${product.points} points, ${price}${isBestValue ? ', best value' : ''}`}
      style={[styles.row, isPicked && styles.rowPicked]}
    >
      <View style={[styles.radio, isPicked && styles.radioOn]}>{isPicked && <Icon name="check" size={14} color={color.onPrimary} />}</View>
      <View style={styles.left}>
        <Text style={styles.points}>{product.points.toLocaleString('en-US')}</Text>
        <Text style={styles.unit}>points</Text>
        {isBestValue && (
          <View style={styles.tag}>
            <Text style={styles.tagText}>Best value</Text>
          </View>
        )}
      </View>
      <Text style={styles.price}>{price}</Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  // gradely-app's choice row (new class): a 1px ruled box, the picked one outlined in navy with a filled radio.
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 58, paddingVertical: 11, paddingHorizontal: 16, borderRadius: radius.field, borderWidth: 1, borderColor: color.line, backgroundColor: color.surface },
  rowPicked: { borderColor: color.primary },
  radio: { width: 22, height: 22, borderRadius: radius.pill, borderWidth: 1.5, borderColor: color.chevron, alignItems: 'center', justifyContent: 'center' },
  radioOn: { backgroundColor: color.primary, borderWidth: 0 },
  left: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  points: { fontFamily: font.rowTitle, fontSize: 17, color: color.ink },
  unit: { fontFamily: font.uiRegular, fontSize: 13, color: color.inkMuted },
  tag: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: color.highlight },
  tagText: { fontFamily: font.eyebrow, fontSize: 11, color: color.ink },
  price: { fontFamily: font.rowTitle, fontSize: 16, color: color.ink },
});
