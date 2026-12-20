import React from 'react';
import { StyleSheet, View } from 'react-native';
import { color, radius, space } from '@/theme/theme';

type Props = { isFirst: boolean; isLast: boolean; children: React.ReactNode };

/**
 * One row's part of a ruled card. A FlashList cannot sit inside a Card, so each row draws its slice of the frame
 * (the same way Settings' Music list does): side lines on all, a line above each, rounded top on the first, bottom line and corners on the last.
 */
export function CardSlice({ isFirst, isLast, children }: Props) {
  return <View style={[styles.slice, isFirst && styles.first, isLast && styles.last]}>{children}</View>;
}

const styles = StyleSheet.create({
  slice: { marginHorizontal: space.gutter, borderColor: color.line, borderLeftWidth: 1, borderRightWidth: 1, borderTopWidth: 1, overflow: 'hidden' },
  first: { borderTopLeftRadius: radius.card, borderTopRightRadius: radius.card },
  last: { borderBottomWidth: 1, borderBottomLeftRadius: radius.card, borderBottomRightRadius: radius.card },
});
