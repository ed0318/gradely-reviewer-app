import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { InfoNote } from '@/components/InfoNote';
import { color, font, space } from '@/theme/theme';
import type { EarnFooter as EarnFooterView } from '../earnView';

type Props = { footer: EarnFooterView; onPress: () => void };

/** Pinned under the page: the one button (Watch an ad, or Try again), or the words that say this round is used up. */
export function EarnFooter({ footer, onPress }: Props) {
  return (
    <View style={styles.root}>
      {footer.kind === 'capped' ? (
        <InfoNote icon="clock" text={footer.text} />
      ) : (
        <Button label={footer.label} accessibilityLabel={footer.accessibilityLabel} onPress={onPress} isBusy={footer.isBusy} isDisabled={footer.isDisabled} style={styles.button} />
      )}
      <Text style={styles.rule}>Points from ads stay with you. They cannot be sent.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 8, paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: 30 },
  button: { minHeight: 52 },
  rule: { fontFamily: font.uiRegular, fontSize: 12.5, lineHeight: 18, color: color.inkMuted, textAlign: 'center' },
});
