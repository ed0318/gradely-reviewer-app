import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Eyebrow } from '@/components/Eyebrow';
import { Segmented } from '@/components/Segmented';
import { color, font, space } from '@/theme/theme';
import type { FlashcardDeckPrefs } from '@/features/study/studyTypes';
import { pluralCards, type CardCounts } from '../flashcardDeck';
import { FlashcardAllKnown } from './FlashcardAllKnown';

type Props = {
  topicTitle: string;
  counts: CardCounts;
  prefs: FlashcardDeckPrefs;
  onChangeOrder: (order: FlashcardDeckPrefs['order']) => void;
  onChangeSubset: (subset: FlashcardDeckPrefs['subset']) => void;
  onStart: () => void;
  onClearMarks: () => void;
};

/** Before the deck, and again on Start over: the topic's state, the order and subset choices, and Start. */
export function FlashcardSetup({ topicTitle, counts, prefs, onChangeOrder, onChangeSubset, onStart, onClearMarks }: Props) {
  const isNothingLeft = prefs.subset === 'still_learning' && counts.learning === 0;
  const startCount = prefs.subset === 'all' ? counts.total : counts.learning;
  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Card style={styles.summary}>
          <Text style={styles.topic}>{topicTitle}</Text>
          <Text style={styles.counts}>
            <Text style={styles.count}>{pluralCards(counts.total)}</Text> · <Text style={styles.count}>{counts.known}</Text> known · <Text style={styles.count}>{counts.learning}</Text> still
            learning
          </Text>
        </Card>
        <View>
          <Eyebrow label="ORDER" />
          <View style={styles.control}>
            <Segmented
              options={[
                { key: 'in_order', label: 'In order' },
                { key: 'shuffled', label: 'Shuffled' },
              ]}
              value={prefs.order}
              onChange={(key) => onChangeOrder(key as FlashcardDeckPrefs['order'])}
            />
          </View>
        </View>
        <View>
          <Eyebrow label="CARDS" />
          <View style={styles.control}>
            <Segmented
              options={[
                { key: 'all', label: 'All', badge: counts.total, accessibilityLabel: `All, ${pluralCards(counts.total)}` },
                { key: 'still_learning', label: 'Still learning', badge: counts.learning, accessibilityLabel: `Still learning, ${pluralCards(counts.learning)}` },
              ]}
              value={prefs.subset}
              onChange={(key) => onChangeSubset(key as FlashcardDeckPrefs['subset'])}
            />
          </View>
        </View>
        {counts.known > 0 && !isNothingLeft && <Button label="Clear my marks" variant="quiet" accessibilityLabel="Clear my marks for this topic" onPress={onClearMarks} />}
        {isNothingLeft && <FlashcardAllKnown onStudyAll={() => onChangeSubset('all')} onClearMarks={onClearMarks} />}
      </ScrollView>
      {!isNothingLeft && (
        <View style={styles.footer}>
          <Button label={`Start, ${pluralCards(startCount)}`} onPress={onStart} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center' },
  content: { gap: space.section, paddingHorizontal: space.gutter, paddingTop: 8, paddingBottom: 16 },
  summary: { gap: 6, padding: 16, paddingHorizontal: 18 },
  topic: { fontFamily: font.rowTitle, fontSize: 16, color: color.ink },
  counts: { fontFamily: font.uiRegular, fontSize: 13, color: color.inkMuted },
  count: { fontFamily: font.monoStrong, color: color.ink },
  control: { flexDirection: 'row' },
  footer: { paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: space.footerBottom },
});
