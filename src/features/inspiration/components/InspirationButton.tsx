import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { IOS, IOS_DIM, PRESS_CLIP, RIPPLE_ON_PRIMARY } from '@/theme/press';
import { color, font } from '@/theme/theme';
import { INSPIRATION_CONTINUE_LABEL } from '../inspirationWords';
import { INSPIRATION_SUN_YELLOW } from '../inspirationPalette';

/** A navy pill inside a thin sun-yellow ring (the sun's corona). Only the inner pill answers a press. */
export function InspirationButton({ onPress }: { onPress: () => void }) {
  return (
    <View style={styles.ring}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={INSPIRATION_CONTINUE_LABEL}
        android_ripple={RIPPLE_ON_PRIMARY}
        style={({ pressed }) => [styles.pill, PRESS_CLIP, IOS && pressed && IOS_DIM]}
      >
        <Text maxFontSizeMultiplier={1.3} style={styles.label}>
          {INSPIRATION_CONTINUE_LABEL}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { borderWidth: 2, borderColor: INSPIRATION_SUN_YELLOW, borderRadius: 32, padding: 2 },
  pill: { minHeight: 56, borderRadius: 28, backgroundColor: color.primary, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: font.eyebrow, fontSize: 16, letterSpacing: 0.3, color: color.onPrimary },
});
