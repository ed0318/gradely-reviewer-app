import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { color, font, space } from '@/theme/theme';

type Props = { onContinue: () => void; onNotNow: () => void };

/**
 * Shown before the packs, on every visit, to a person under 13 or one the server has not described yet. Nothing is
 * stored: asking again next time is the point.
 */
export function AskParentBeforeBuying({ onContinue, onNotNow }: Props) {
  return (
    <View style={styles.root}>
      <Text style={styles.title} accessibilityRole="header">
        Ask a parent before you buy
      </Text>
      <Text style={styles.body}>Buying points costs real money. Show a parent or guardian the packs and the price, and ask if you can buy.</Text>
      <Text style={styles.body}>Google Play or the App Store may ask them to approve it too.</Text>
      <View style={styles.buttons}>
        <Button label="Continue" onPress={onContinue} />
        <Button label="Not now" variant="quiet" onPress={onNotNow} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: space.gutter, paddingTop: 24, gap: 12 },
  title: { fontFamily: font.sheetTitle, fontSize: 22, letterSpacing: -0.3, color: color.ink },
  body: { fontFamily: font.uiRegular, fontSize: 14, lineHeight: 21, color: color.inkMuted },
  buttons: { gap: 4, marginTop: 12 },
});
