import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { isEarnPointsOn } from '@/features/points/earnPointsSwitch';
import { color, font, radius } from '@/theme/theme';
import { LEVEL_WORDS } from '../levelWords';

export type PointsPath = '/points/buy' | '/points/earn';

type Props = {
  onGetPoints: (path: PointsPath) => void;
  onNo: () => void;
  isBusy: boolean;
};

/**
 * The level modal's buttons when the balance is short, stacked full width so none sits alone on a row at any text size:
 * Buy points where Yes would be (primary), then Earn points when that is on, then No.
 */
export function LevelShortActions({ onGetPoints, onNo, isBusy }: Props) {
  return (
    <View style={styles.root}>
      <Pressable style={styles.buy} onPress={() => onGetPoints('/points/buy')} accessibilityRole="button" accessibilityLabel={LEVEL_WORDS.buyPoints}>
        <Text style={styles.buyLabel}>{LEVEL_WORDS.buyPoints}</Text>
      </Pressable>
      {isEarnPointsOn && (
        <Pressable style={styles.earn} onPress={() => onGetPoints('/points/earn')} accessibilityRole="button" accessibilityLabel={LEVEL_WORDS.earnPoints}>
          <Text style={styles.earnLabel}>{LEVEL_WORDS.earnPoints}</Text>
        </Pressable>
      )}
      <Pressable style={styles.no} onPress={onNo} disabled={isBusy} accessibilityRole="button" accessibilityLabel="No" accessibilityState={{ disabled: isBusy }}>
        <Text style={styles.noLabel}>No</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignSelf: 'stretch', gap: 8, marginTop: 8 },
  buy: {
    minHeight: 50,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: radius.field,
    backgroundColor: color.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buyLabel: {
    fontFamily: font.eyebrow,
    fontSize: 14,
    color: color.onPrimary,
    textAlign: 'center',
  },
  earn: {
    minHeight: 50,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: radius.field,
    borderWidth: 1.5,
    borderColor: color.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  earnLabel: {
    fontFamily: font.eyebrow,
    fontSize: 14,
    color: color.primary,
    textAlign: 'center',
  },
  no: {
    minHeight: 50,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: radius.field,
    backgroundColor: color.rule,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noLabel: {
    fontFamily: font.eyebrow,
    fontSize: 14,
    color: color.ink,
    textAlign: 'center',
  },
});
