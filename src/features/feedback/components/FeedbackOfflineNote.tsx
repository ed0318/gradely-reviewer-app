import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { color, font, radius } from '@/theme/theme';

/** The clay note gradely-app shows when a send finds no signal. A polite live region, so a screen reader hears it appear. */
export function FeedbackOfflineNote() {
  return (
    <View style={styles.note} accessibilityLiveRegion="polite">
      <Icon name="wifi" size={20} color={color.clay} />
      <Text style={styles.text}>
        <Text style={styles.title}>You are offline{'\n'}</Text>
        Sending needs internet. What you wrote is kept here. Tap Send when you are back online.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  note: { flexDirection: 'row', gap: 12, padding: 14, paddingHorizontal: 16, borderRadius: radius.card, backgroundColor: color.clayTint, marginBottom: 18 },
  text: { flex: 1, fontFamily: font.uiRegular, fontSize: 13, lineHeight: 19, color: color.clay },
  title: { fontFamily: font.eyebrow, color: color.clay },
});
