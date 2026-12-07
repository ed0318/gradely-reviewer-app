import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { color, font, radius, space } from '@/theme/theme';

const TITLE = 'Export questions to Excel';
const SUBTITLE = "Share this topic's questions and answers as a spreadsheet.";
const BUSY_LABEL = 'Making the file';

/** Under the Import row on a topic: icon, title, one line of why, and a spinner in place of the chevron while it works. */
export function ExportQuestionsRow({ isBusy, onPress }: { isBusy: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={isBusy ? undefined : onPress}
      style={styles.row}
      accessibilityRole="button"
      accessibilityLabel={isBusy ? BUSY_LABEL : TITLE}
      accessibilityHint={SUBTITLE}
      accessibilityState={{ busy: isBusy }}
    >
      <Icon name="download" size={18} color={color.primary} />
      <View style={styles.words}>
        <Text style={styles.title}>{TITLE}</Text>
        <Text style={styles.subtitle}>{SUBTITLE}</Text>
      </View>
      {isBusy ? <ActivityIndicator size="small" color={color.primary} /> : <Icon name="chevronRight" size={19} color={color.chevron} />}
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
