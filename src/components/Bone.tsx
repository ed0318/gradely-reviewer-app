import React from 'react';
import { DimensionValue, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { color } from '@/theme/theme';

type Props = { width: DimensionValue; height: number; style?: StyleProp<ViewStyle> };

/** One grey placeholder bar of a skeleton: the `rule` colour, fully rounded, as in gradely-app. */
export function Bone({ width, height, style }: Props) {
  return <View style={[styles.bone, { width, height }, style]} />;
}

const styles = StyleSheet.create({
  bone: { backgroundColor: color.rule, borderRadius: 999 },
});
