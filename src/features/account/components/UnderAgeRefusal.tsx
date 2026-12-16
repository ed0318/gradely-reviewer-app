import React, { useEffect } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { color, font } from '@/theme/theme';

const TITLE = 'Gradely Reviewer is for ages 11 and up';

/** The under-11 refusal, drawn in the age dialog's card in place of the fields. Announced when it opens. */
export function UnderAgeRefusal({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    // iOS has no live regions; Android's is on the container below. One announcement, nothing to clean up.
    void AccessibilityInfo.announceForAccessibility(TITLE);
  }, []);

  return (
    <View accessibilityLiveRegion="assertive" style={styles.root}>
      <Text style={styles.title} accessibilityRole="header">
        {TITLE}
      </Text>
      <Text style={styles.body}>We could not make an account. Sign-up stays closed on this phone for 24 hours. This phone keeps only the time you tried, not your birth date, and nothing was sent to us. You are welcome to come back when you are 11 or older.</Text>
      <View style={styles.buttons}>
        <Button label="Close" onPress={onClose} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 10 },
  title: { fontFamily: font.sheetTitle, fontSize: 19, letterSpacing: -0.3, color: color.ink, textAlign: 'center' },
  body: { fontFamily: font.uiRegular, fontSize: 13, lineHeight: 19, color: color.inkMuted, textAlign: 'center' },
  buttons: { marginTop: 10 },
});
