import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Eyebrow } from '@/components/Eyebrow';
import { InfoNote } from '@/components/InfoNote';
import { color, font, radius, space } from '@/theme/theme';
import { TOPIC_FULL_LINE, describeExcelRoomNote } from '@/features/questions/topicLimitWords';
import { describeImportButton, describeQuestions, describeSkippedLine, describeTypeCounts } from '../importMessages';
import type { ParsedQuestions } from '../questionSheet';
import { ImportIssueList } from './ImportIssueList';

type Props = {
  parsed: ParsedQuestions;
  source: string;
  /** How many questions the Import button will add: the new ones that fit in the topic. */
  landingCount: number;
  /** Questions already in the topic or repeated in the file, left out. */
  skippedCount?: number;
  /** New questions in the file, before the room is counted. */
  newCount?: number;
  /** How many more questions the topic can take; null when it could not be read. */
  roomLeft?: number | null;
  isSaving: boolean;
  onImport: () => void;
};

/** What the sheet held, what was left out and why, and the Import button. */
export function ImportPreview({ parsed, source, landingCount, skippedCount = 0, newCount, roomLeft = null, isSaving, onImport }: Props) {
  const total = parsed.questions.length;
  const addable = newCount ?? total;
  const typeCounts = describeTypeCounts(parsed.questions);
  const isEmpty = landingCount === 0;
  const isTopicFull = roomLeft === 0;
  return (
    <View>
      <Eyebrow label="PREVIEW" trailing={<Text style={styles.source}>{source}</Text>} />
      <View style={styles.ready}>
        <Text style={styles.readyTitle}>{describeQuestions(total)} ready</Text>
        {typeCounts !== '' && <Text style={styles.readySub}>{typeCounts}</Text>}
        {skippedCount > 0 && <Text style={styles.readySub}>{describeSkippedLine(skippedCount)}</Text>}
      </View>
      <ImportIssueList issues={parsed.issues} hasQuestions={total > 0} />
      {isTopicFull && <InfoNote tone="danger" icon="error" text={TOPIC_FULL_LINE} style={styles.capNote} />}
      {roomLeft !== null && roomLeft > 0 && addable > roomLeft && <InfoNote text={describeExcelRoomNote(roomLeft)} style={styles.capNote} />}
      <Pressable
        style={[styles.button, isEmpty && styles.buttonEmpty]}
        disabled={isEmpty || isSaving}
        onPress={onImport}
        accessibilityRole="button"
        accessibilityLabel={describeImportButton(landingCount, skippedCount, isTopicFull)}
        accessibilityState={{ disabled: isEmpty || isSaving, busy: isSaving }}
      >
        <Text style={styles.buttonLabel}>{describeImportButton(landingCount, skippedCount, isTopicFull)}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  source: { fontFamily: font.mono, fontSize: 11, color: color.inkMuted, maxWidth: 200 },
  ready: { backgroundColor: color.surface, borderWidth: 1, borderColor: color.line, borderRadius: radius.card, padding: 16 },
  readyTitle: { fontFamily: font.title, fontSize: 19, color: color.ink },
  readySub: { fontFamily: font.uiRegular, fontSize: 12.5, color: color.inkMuted, marginTop: 4 },
  capNote: { marginTop: space.section },
  button: { minHeight: 54, borderRadius: radius.field, backgroundColor: color.primary, alignItems: 'center', justifyContent: 'center', marginTop: 14 },
  buttonEmpty: { opacity: 0.45 },
  buttonLabel: { fontFamily: font.eyebrow, fontSize: 15, color: color.onPrimary },
});
