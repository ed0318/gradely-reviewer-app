import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Segmented, type SegmentOption } from '@/components/Segmented';
import { color, font } from '@/theme/theme';
import { describeGradeOption, describeGradeOptionSpoken, TEMPLATE_IMPORT_WORDS } from '../templateImportWords';
import type { SchoolGrade } from '../templateTypes';

const ALL_KEY = 'all';
const WORDS = TEMPLATE_IMPORT_WORDS.subjects;

type Props = {
  /** The grades to offer, ascending: only those that have sets. */
  grades: readonly SchoolGrade[];
  /** The grade applied; null = all grades. */
  grade: SchoolGrade | null;
  onChoose: (grade: SchoolGrade | null) => void;
};

/**
 * Elementary and High School only: the label over the grade choice (All, then the grades that have sets). The options show the bare number and
 * speak "Grade 5" / "All grades". One row at every text size, so it does not wrap (`wrapAtLargeText` would stack seven options into four rows).
 * Shared by the import and browse subject screens.
 */
export function TemplateGradePicker({ grades, grade, onChoose }: Props) {
  const options = useMemo<SegmentOption[]>(
    () => [
      { key: ALL_KEY, label: WORDS.gradeAllOption, accessibilityLabel: WORDS.gradeAllSpoken },
      ...grades.map((entry) => ({ key: String(entry), label: describeGradeOption(entry), accessibilityLabel: describeGradeOptionSpoken(entry) })),
    ],
    [grades],
  );
  const choose = (key: string) => onChoose(grades.find((entry) => String(entry) === key) ?? null);
  return (
    <View style={styles.block}>
      <Text style={styles.label}>{WORDS.gradeLabel}</Text>
      <View style={styles.segmented}>
        <Segmented options={options} value={grade === null ? ALL_KEY : String(grade)} onChange={choose} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { marginBottom: 18 },
  label: { fontFamily: font.eyebrow, fontSize: 11, letterSpacing: 1, color: color.inkMuted, marginBottom: 9 },
  segmented: { flexDirection: 'row' },
});
