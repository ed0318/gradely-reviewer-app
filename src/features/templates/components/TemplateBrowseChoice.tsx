import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { color, font } from '@/theme/theme';
import { describeChoiceLabel } from '../templateBrowseWords';

type Props = { letter: string; text: string; isCorrect: boolean };

/** One lettered choice. The right one has a check, bolder words and "correct answer" for the reader: never colour alone. */
export const TemplateBrowseChoice = React.memo(function TemplateBrowseChoice({ letter, text, isCorrect }: Props) {
  return (
    <View style={styles.row} accessible accessibilityLabel={describeChoiceLabel(letter, text, isCorrect)}>
      <View style={styles.slot} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {isCorrect && <Icon name="check" size={16} color={color.ok} />}
      </View>
      <Text style={styles.letter} importantForAccessibility="no">{`${letter}.`}</Text>
      <Text style={[styles.text, isCorrect && styles.correct]} importantForAccessibility="no">{text}</Text>
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  slot: { width: 16, flexShrink: 0, minHeight: 19, justifyContent: 'center' },
  letter: { minWidth: 20, flexShrink: 0, fontFamily: font.eyebrow, fontSize: 13, lineHeight: 19, color: color.inkMuted },
  text: { flex: 1, minWidth: 0, fontFamily: font.uiRegular, fontSize: 13, lineHeight: 19, color: color.ink },
  correct: { fontFamily: font.rowTitle, color: color.ok },
});
