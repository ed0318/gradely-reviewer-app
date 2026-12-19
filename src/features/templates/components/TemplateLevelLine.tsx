import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { EducationLevel } from '@/api/educationLevel';
import { color, font, space } from '@/theme/theme';
import { describeEducationLevel, TEMPLATE_WORDS } from '../templateWords';

type Props = { level: EducationLevel; otherText: string | null };

/** The page's heading line: the person's level, and why the list is theirs. Not tappable: changing the level is a paid reset in Settings. */
export function TemplateLevelLine({ level, otherText }: Props) {
  return (
    <View style={styles.block}>
      <Text style={styles.level}>{describeEducationLevel(level, otherText)}</Text>
      <Text style={styles.hint}>{TEMPLATE_WORDS.levelHint}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { marginBottom: space.section, gap: 2 },
  level: { fontFamily: font.rowTitle, fontSize: 16, color: color.ink },
  hint: { fontFamily: font.rowSubtitle, fontSize: 13, color: color.inkMuted },
});
