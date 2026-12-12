import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { color, font, space } from '@/theme/theme';
import { TOPICS_MORE_ERROR, TOPICS_MORE_RETRY } from '../topicsListView';

type Props = { isExhausted: boolean; count: number; hasMoreFailed?: boolean; onRetry?: () => void };

/** The end of the Topics list: a count once everything is loaded, what went wrong with Try again after a failed read, or a small gap while more may come. */
export function TopicListFooter({ isExhausted, count, hasMoreFailed = false, onRetry }: Props) {
  if (hasMoreFailed && onRetry) {
    return (
      <View style={styles.error}>
        <Text style={styles.text}>{TOPICS_MORE_ERROR}</Text>
        <Button label={TOPICS_MORE_RETRY} variant="quiet" onPress={onRetry} />
      </View>
    );
  }
  if (!isExhausted) return <View style={styles.thin} />;
  return <Text style={styles.label}>{`That's everyone · ${count.toLocaleString()} ${count === 1 ? 'topic' : 'topics'}`}</Text>;
}

const styles = StyleSheet.create({
  thin: { height: 12 },
  label: { fontFamily: font.mono, fontSize: 11, color: color.inkMuted, textAlign: 'center', paddingTop: 4, paddingBottom: 18 },
  error: { alignItems: 'center', paddingHorizontal: space.gutter, paddingTop: 14 },
  text: { fontFamily: font.uiRegular, fontSize: 13, color: color.inkMuted, textAlign: 'center' },
});
