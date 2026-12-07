import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { color, font, radius } from '@/theme/theme';

const SUBTITLE = 'Fill it in with Excel or Google Sheets, then choose it here.';

/** "Download the template": opens the share sheet with the sheet this screen reads. */
export function TemplateCard({ onPress }: { onPress: () => void }) {
  return (
    <Pressable style={styles.card} onPress={onPress} accessibilityRole="button" accessibilityLabel="Download the template" accessibilityHint={SUBTITLE}>
      <Icon name="download" size={18} color={color.primary} />
      <View style={styles.words}>
        <Text style={styles.title}>Download the template</Text>
        <Text style={styles.subtitle}>{SUBTITLE}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: color.primaryTint,
    borderRadius: radius.card,
    padding: 14,
    marginTop: 12,
  },
  words: { flex: 1 },
  title: { fontFamily: font.rowTitle, fontSize: 14, color: color.primary },
  subtitle: { fontFamily: font.rowSubtitle, fontSize: 12, color: color.inkMuted, marginTop: 2 },
});
