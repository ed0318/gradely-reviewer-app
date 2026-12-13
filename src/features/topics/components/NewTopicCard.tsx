import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { useIsLargeText } from '@/layout/useIsLargeText';
import { IOS, IOS_DIM, RIPPLE, RIPPLE_ON_PRIMARY } from '@/theme/press';
import { color, font } from '@/theme/theme';

type Props = {
  onPress: () => void;
  /** No topics yet: this card takes the navy look and leads, as the first thing to do. */
  isFirstStep?: boolean;
};

/** Home's "New topic · always free" card, beside "New exam". */
export function NewTopicCard({ onPress, isFirstStep = false }: Props) {
  // Beside New exam at ordinary sizes; at large text the pair stacks (see Home) and each takes the full width.
  const isLargeText = useIsLargeText();
  return (
    <Card style={[isFirstStep && styles.cardFirst, !isLargeText && styles.cardBeside]}>
      <Pressable
        onPress={onPress}
        android_ripple={isFirstStep ? RIPPLE_ON_PRIMARY : RIPPLE}
        style={({ pressed }) => [styles.press, IOS && pressed && IOS_DIM]}
        accessibilityRole="button"
        accessibilityLabel="New topic, always free"
      >
        <Icon name="add" size={24} color={isFirstStep ? color.onPrimary : color.primary} />
        <View style={styles.words}>
          <Text style={[styles.title, isFirstStep && styles.titleFirst]}>New topic</Text>
          <Text style={[styles.sub, isFirstStep && styles.subFirst]}>always free</Text>
        </View>
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  cardFirst: { backgroundColor: color.primary, borderColor: color.primary },
  cardBeside: { flex: 1 },
  press: { minHeight: 108, justifyContent: 'space-between', gap: 22, padding: 16 },
  words: { gap: 2 },
  title: { fontFamily: font.title, fontSize: 20, color: color.ink },
  titleFirst: { color: color.onPrimary },
  sub: { fontFamily: font.uiRegular, fontSize: 12, color: color.inkMuted },
  subFirst: { color: color.onNavyMuted },
});
