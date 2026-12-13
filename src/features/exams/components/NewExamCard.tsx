import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { useIsLargeText } from '@/layout/useIsLargeText';
import { IOS, IOS_DIM, RIPPLE, RIPPLE_ON_PRIMARY } from '@/theme/press';
import { color, font } from '@/theme/theme';

/**
 * Home's "New exam · 0.25 points per item" card, beside "New topic". On a phone with no topics yet
 * (`hasNoTopics`) it turns plain and says "Needs a topic", so New topic leads; it still opens, and the
 * screen it opens explains.
 */
export function NewExamCard({ hasNoTopics = false }: { hasNoTopics?: boolean }) {
  // Beside New topic at ordinary sizes; at large text the pair stacks (see Home) and each takes the full width.
  const isLargeText = useIsLargeText();
  const sub = hasNoTopics ? 'Needs a topic' : '0.25 points per item';
  return (
    <Card style={[!hasNoTopics && styles.card, !isLargeText && styles.cardBeside]}>
      <Pressable
        onPress={() => router.push('/exam/new')}
        android_ripple={hasNoTopics ? RIPPLE : RIPPLE_ON_PRIMARY}
        style={({ pressed }) => [styles.press, IOS && pressed && IOS_DIM]}
        accessibilityRole="button"
        accessibilityLabel={hasNoTopics ? 'New exam. Needs a topic first.' : 'New exam, 0.25 points per item'}
      >
        <Icon name="exam" size={24} color={hasNoTopics ? color.primary : color.onPrimary} />
        <View style={styles.words}>
          <Text style={[styles.title, hasNoTopics && styles.titleMuted]}>New exam</Text>
          <Text style={[styles.sub, hasNoTopics && styles.subMuted]}>{sub}</Text>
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
  titleMuted: { color: color.ink },
  sub: { fontFamily: font.uiRegular, fontSize: 12, color: color.onNavyMuted },
  subMuted: { color: color.inkMuted },
});
