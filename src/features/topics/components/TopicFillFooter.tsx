import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { color, font, space } from '@/theme/theme';
import type { QuestionTypeFilter } from '../questionTypeFilter';
import { FILL_ERROR_FOOTER, FILL_RETRY_LABEL, describeFillLoading } from '../topicFilterMessages';
import { TopicFillSpinner } from './TopicFillSpinner';

type Props = {
  filter: QuestionTypeFilter;
  isFilling: boolean;
  hasFillFailed: boolean;
  onRetry: () => void;
};

/** Under the rows of a chosen type while the rest arrive: a spinner, or what went wrong with Try again. Nothing otherwise. */
export function TopicFillFooter({ filter, isFilling, hasFillFailed, onRetry }: Props) {
  if (filter === 'all') return null;
  if (isFilling) return <TopicFillSpinner text={describeFillLoading(filter)} />;
  if (!hasFillFailed) return null;
  return (
    <View style={styles.root}>
      <Text style={styles.text}>{FILL_ERROR_FOOTER}</Text>
      <Button label={FILL_RETRY_LABEL} variant="quiet" onPress={onRetry} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', paddingHorizontal: space.gutter, paddingTop: 14 },
  text: { fontFamily: font.uiRegular, fontSize: 13, color: color.inkMuted, textAlign: 'center' },
});
