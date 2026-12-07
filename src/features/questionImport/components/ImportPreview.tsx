import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Eyebrow } from '@/components/Eyebrow';
import { InfoNote } from '@/components/InfoNote';
import { color, font, radius, space } from '@/theme/theme';
import { MAX_IMPORT_QUESTIONS } from '../importLimits';
import { describeCapNote, describeImportButton, describeQuestions, describeTypeCounts } from '../importMessages';
import type { ParsedQuestions } from '../questionSheet';
import { ImportIssueList } from './ImportIssueList';

type Props = {
  parsed: ParsedQuestions;
  source: string;
  /** How many questions the Import button will add, after the per-import cap. */
  landingCount: number;
  isSaving: boolean;
  onImport: () => void;
};

/** What the sheet held, what was left out and why, and the Import button. */
export function ImportPreview({ parsed, source, landingCount, isSaving, onImport }: Props) {
  const total = parsed.questions.length;
  const typeCounts = describeTypeCounts(parsed.questions);
  const isEmpty = landingCount === 0;
  return (
    <View>
      <Eyebrow label="PREVIEW" trailing={<Text style={styles.source}>{source}</Text>} />
      <View style={styles.ready}>
        <Text style={styles.readyTitle}>{describeQuestions(total)} ready</Text>
        {typeCounts !== '' && <Text style={styles.readySub}>{typeCounts}</Text>}
      </View>
      <ImportIssueList issues={parsed.issues} hasQuestions={total > 0} />
      {total > MAX_IMPORT_QUESTIONS && <InfoNote text={describeCapNote(total, MAX_IMPORT_QUESTIONS)} style={styles.capNote} />}
      <Pressable
        style={[styles.button, isEmpty && styles.buttonEmpty]}
        disabled={isEmpty || isSaving}
        onPress={onImport}
        accessibilityRole="button"
        accessibilityLabel={describeImportButton(landingCount)}
        accessibilityState={{ disabled: isEmpty || isSaving, busy: isSaving }}
      >
        <Text style={styles.buttonLabel}>{describeImportButton(landingCount)}</Text>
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
