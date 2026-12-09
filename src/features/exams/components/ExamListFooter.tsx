import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { color, font, space } from '@/theme/theme';
import { EXAMS_FILL_ERROR, EXAMS_FILL_RETRY, EXAMS_LOADING_MORE } from '../examListText';
import { ExamListSpinner } from './ExamListSpinner';

type Props = { isFilling: boolean; hasFillFailed: boolean; onRetry: () => void };

/** Under the rows while the rest arrive ("Loading more exams"), or what went wrong with Try again. Nothing otherwise. */
export function ExamListFooter({ isFilling, hasFillFailed, onRetry }: Props) {
  if (isFilling) return <ExamListSpinner text={EXAMS_LOADING_MORE} />;
  if (!hasFillFailed) return <View style={styles.end} />;
  return (
    <View style={styles.error}>
      <Text style={styles.text}>{EXAMS_FILL_ERROR}</Text>
      <Button label={EXAMS_FILL_RETRY} variant="quiet" onPress={onRetry} />
    </View>
  );
}

const styles = StyleSheet.create({
  end: { height: 12 },
  error: { alignItems: 'center', paddingHorizontal: space.gutter, paddingTop: 14 },
  text: { fontFamily: font.uiRegular, fontSize: 13, color: color.inkMuted, textAlign: 'center' },
});
