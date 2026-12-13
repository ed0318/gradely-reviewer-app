import React, { memo, useCallback } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Card } from '@/components/Card';
import type { TopicListItem } from '@/db/records';
import { IOS, IOS_DIM, RIPPLE } from '@/theme/press';
import { color, font } from '@/theme/theme';
import { describeQuestionCount } from '../describeQuestionCount';
import { STRIP_CARD_WIDTH } from '../stripCardWidth';

/** One topic in Home's "Your topics" strip: its name and how many questions it holds. */
type Props = { topic: TopicListItem; onOpen: (topicId: string) => void; /** From `findStripCardWidth`; 148 when not given. */ width?: number };

export const TopicStripCard = memo(function TopicStripCard({ topic, onOpen, width = STRIP_CARD_WIDTH }: Props) {
  const handleOpen = useCallback(() => onOpen(topic.id), [onOpen, topic.id]);
  return (
    <Card style={{ width }}>
      <Pressable
        onPress={handleOpen}
        android_ripple={RIPPLE}
        style={({ pressed }) => [styles.press, IOS && pressed && IOS_DIM]}
        accessibilityRole="button"
        accessibilityLabel={`${topic.title}, ${describeQuestionCount(topic.questionCount)}`}
      >
        <Text style={styles.name} numberOfLines={3}>
          {topic.title}
        </Text>
        <Text style={styles.count}>{describeQuestionCount(topic.questionCount)}</Text>
      </Pressable>
    </Card>
  );
});

const styles = StyleSheet.create({
  press: { minHeight: 86, justifyContent: 'space-between', gap: 10, padding: 14 },
  name: { fontFamily: font.rowTitle, fontSize: 14, lineHeight: 18, color: color.ink },
  count: { fontFamily: font.mono, fontSize: 12, color: color.inkMuted },
});
