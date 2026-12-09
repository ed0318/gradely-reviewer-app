import React from 'react';
import { Pressable, Text } from 'react-native';
import { tourStyles as styles } from '../tourStyles';

export function TourOutlineButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable style={({ pressed }) => [styles.outline, pressed && styles.pressed]} onPress={onPress} accessibilityRole="button">
      <Text style={styles.outlineLabel}>{label}</Text>
    </Pressable>
  );
}
