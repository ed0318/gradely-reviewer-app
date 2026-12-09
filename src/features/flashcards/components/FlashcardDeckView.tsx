import React, { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Note } from '@/components/Note';
import { ProgressBar } from '@/components/ProgressBar';
import { color, font, space } from '@/theme/theme';
import type { FlashcardRun } from '../hooks/useFlashcardRun';
import { FlashcardCard } from './FlashcardCard';
import { FlashcardMarkButtons } from './FlashcardMarkButtons';

type Props = {
  topicTitle: string;
  run: FlashcardRun;
  isMarkUnsaved: boolean;
  onMark: (questionId: string, isKnown: boolean) => void;
};

/** The deck: where you are, the card, and the two marks. The card is remade for each question. */
export function FlashcardDeckView({ topicTitle, run, isMarkUnsaved, onMark }: Props) {
  const question = run.cards[run.index];
  const total = run.cards.length;
  const markKnown = useCallback(() => onMark(question.id, true), [onMark, question.id]);
  const markLearning = useCallback(() => onMark(question.id, false), [onMark, question.id]);

  return (
    <View style={styles.root}>
      <View style={styles.titleRow}>
        <Text style={styles.title} numberOfLines={1}>
          {topicTitle}
        </Text>
        <Text style={styles.position}>
          {run.index + 1} of {total}
        </Text>
      </View>
      {/* Decorative: the "n of N" text carries the number for a screen reader. */}
      <View style={styles.bar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <ProgressBar progress={run.index / total} />
      </View>
      <FlashcardCard key={question.id} question={question} position={run.index + 1} total={total} onMark={onMark} />
      <View style={styles.footer}>
        {isMarkUnsaved && <Note tone="danger" icon="error" text="That mark was not saved on this phone. It counts only until you leave." />}
        <FlashcardMarkButtons onKnown={markKnown} onLearning={markLearning} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, gap: 10, paddingHorizontal: space.gutter, paddingTop: 8, width: '100%', maxWidth: 560, alignSelf: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  title: { flex: 1, fontFamily: font.rowTitle, fontSize: 16, color: color.ink },
  position: { fontFamily: font.monoStrong, fontSize: 13, color: color.inkMuted },
  bar: { flexDirection: 'row' },
  footer: { gap: 10, paddingTop: 4, paddingBottom: 24 },
});
