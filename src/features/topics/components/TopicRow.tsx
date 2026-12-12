import React, { memo, useCallback } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import type { TopicListItem } from '@/db/records';
import { formatDateAndTime, formatDateAndTimeSpoken } from '@/lib/formatDateTime';
import { useIsLargeText } from '@/layout/useIsLargeText';
import { color, font, space } from '@/theme/theme';
import { describeQuestionCount } from '../describeQuestionCount';

type Props = { topic: TopicListItem; onOpen: (topicId: string) => void };

/**
 * One topic on the Topics tab: its title, its subject and question count, then when it was last
 * updated. Drawn like a `Row` (a third line made it a row of its own); the card around it is this
 * component's, the list around that is the caller's.
 */
export const TopicRow = memo(function TopicRow({ topic, onOpen }: Props) {
  // As `Row`: one line at ordinary sizes. At large text the title shows in full and the other lines take up to three.
  const isLargeText = useIsLargeText();
  const lines = isLargeText ? 3 : 1;
  const handleOpen = useCallback(() => onOpen(topic.id), [onOpen, topic.id]);
  const questions = describeQuestionCount(topic.questionCount);
  const counts = topic.subjectLabel ? `${topic.subjectLabel} · ${questions}` : questions;
  return (
    <Card style={styles.card}>
      <Pressable
        onPress={handleOpen}
        accessibilityRole="button"
        accessibilityLabel={`${topic.title}, ${counts}, updated ${formatDateAndTimeSpoken(topic.updatedAt)}`}
        android_ripple={{ color: color.ripple }}
        style={({ pressed }) => [styles.row, pressed && Platform.OS === 'ios' && styles.pressed]}
      >
        <View style={styles.text}>
          <Text style={styles.title} numberOfLines={isLargeText ? undefined : 1}>
            {topic.title}
          </Text>
          <Text style={styles.subtitle} numberOfLines={lines}>
            {counts}
          </Text>
          <Text style={styles.subtitle} numberOfLines={lines}>
            {`Updated ${formatDateAndTime(topic.updatedAt)}`}
          </Text>
        </View>
        <Icon name="chevronRight" size={19} color={color.chevron} />
      </Pressable>
    </Card>
  );
});

const styles = StyleSheet.create({
  card: { marginBottom: space.gap },
  // The same box, gap and type as `Row`.
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 76, paddingHorizontal: 18, paddingVertical: 10 },
  pressed: { backgroundColor: color.paper },
  text: { flex: 1, minWidth: 0 },
  title: { fontFamily: font.rowTitle, fontSize: 14.5, color: color.ink },
  subtitle: { fontFamily: font.rowSubtitle, fontSize: 12.5, color: color.inkMuted, marginTop: 2 },
});
