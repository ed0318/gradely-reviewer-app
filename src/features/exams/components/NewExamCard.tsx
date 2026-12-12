import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { useIsLargeText } from '@/layout/useIsLargeText';
import { IOS, IOS_DIM, RIPPLE_ON_PRIMARY } from '@/theme/press';
import { color, font } from '@/theme/theme';

/** Home's navy "New exam · 0.25 points per item" card, beside "New topic". */
export function NewExamCard() {
  // Beside New topic at ordinary sizes; at large text the pair stacks (see Home) and each takes the full width.
  const isLargeText = useIsLargeText();
  return (
    <Card style={[styles.card, !isLargeText && styles.cardBeside]}>
      <Pressable
        onPress={() => router.push('/exam/new')}
        android_ripple={RIPPLE_ON_PRIMARY}
        style={({ pressed }) => [styles.press, IOS && pressed && IOS_DIM]}
        accessibilityRole="button"
        accessibilityLabel="New exam, 0.25 points per item"
      >
        <Icon name="exam" size={24} color={color.onPrimary} />
        <View style={styles.words}>
          <Text style={styles.title}>New exam</Text>
          <Text style={styles.sub}>0.25 points per item</Text>
        </View>
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: color.primary, borderColor: color.primary },
  cardBeside: { flex: 1 },
  press: { minHeight: 108, justifyContent: 'space-between', gap: 22, padding: 16 },
  words: { gap: 2 },
  title: { fontFamily: font.title, fontSize: 20, color: color.onPrimary },
  sub: { fontFamily: font.uiRegular, fontSize: 12, color: color.onNavyMuted },
});
