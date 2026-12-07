import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { color, font, radius, space } from '@/theme/theme';

const TITLE = 'Import questions from Excel';
const SUBTITLE = 'Fill in a spreadsheet once instead of typing each question.';

/** The way into the import screen, under a topic's header: icon, title, one line of why, chevron. */
export function ImportQuestionsRow({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.row} accessibilityRole="button" accessibilityLabel={TITLE} accessibilityHint={SUBTITLE}>
      <Icon name="uploadFile" size={18} color={color.primary} />
      <View style={styles.words}>
        <Text style={styles.title}>{TITLE}</Text>
        <Text style={styles.subtitle}>{SUBTITLE}</Text>
      </View>
      <Icon name="chevronRight" size={19} color={color.chevron} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: color.primaryTint,
    borderRadius: radius.card,
    padding: 14,
    marginHorizontal: space.gutter,
    marginBottom: 12,
  },
  words: { flex: 1 },
  title: { fontFamily: font.rowTitle, fontSize: 14, color: color.primary },
  subtitle: { fontFamily: font.rowSubtitle, fontSize: 12, color: color.inkMuted, marginTop: 2 },
});
