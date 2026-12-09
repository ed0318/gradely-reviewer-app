import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';
import { color, font } from '@/theme/theme';

/** The one place study goals are offered: at the foot of the view a student opened to see weak spots. Opens Settings. */
export function WeakSpotsGoalsLink() {
  return (
    <Pressable
      onPress={() => router.push('/settings')}
      hitSlop={14}
      accessibilityRole="link"
      accessibilityLabel="Set an exam date or a daily goal. Opens Settings."
      style={styles.link}
    >
      <Text style={styles.label}>Set an exam date or a daily goal</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  label: { fontFamily: font.eyebrow, fontSize: 13, color: color.primary },
});
