import React, { memo, useCallback } from 'react';
import { StyleSheet } from 'react-native';
import { Card } from '@/components/Card';
import { Row } from '@/components/Row';
import type { TopicListItem } from '@/db/records';
import { space } from '@/theme/theme';
import { describeQuestionCount } from '../describeQuestionCount';

type Props = { topic: TopicListItem; onOpen: (topicId: string) => void };

/** One topic on the Topics tab: its title, and its subject and question count beneath. */
export const TopicRow = memo(function TopicRow({ topic, onOpen }: Props) {
  const handleOpen = useCallback(() => onOpen(topic.id), [onOpen, topic.id]);
  const questions = describeQuestionCount(topic.questionCount);
  return (
    <Card style={styles.card}>
      <Row title={topic.title} subtitle={topic.subjectLabel ? `${topic.subjectLabel} · ${questions}` : questions} showChevron onPress={handleOpen} minHeight={64} />
    </Card>
  );
});

const styles = StyleSheet.create({
  card: { marginBottom: space.gap },
});
