import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { IOS, IOS_DIM, RIPPLE } from '@/theme/press';
import { color, font } from '@/theme/theme';

/** Home's "New topic · always free" card, beside "New exam". */
export function NewTopicCard({ onPress }: { onPress: () => void }) {
  return (
    <Card style={styles.card}>
      <Pressable
        onPress={onPress}
        android_ripple={RIPPLE}
        style={({ pressed }) => [styles.press, IOS && pressed && IOS_DIM]}
        accessibilityRole="button"
        accessibilityLabel="New topic, always free"
      >
        <Icon name="add" size={24} color={color.primary} />
        <View style={styles.words}>
          <Text style={styles.title}>New topic</Text>
          <Text style={styles.sub}>always free</Text>
        </View>
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1 },
  press: { minHeight: 108, justifyContent: 'space-between', gap: 22, padding: 16 },
  words: { gap: 2 },
  title: { fontFamily: font.title, fontSize: 20, color: color.ink },
  sub: { fontFamily: font.uiRegular, fontSize: 12, color: color.inkMuted },
});
