import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { InfoNote } from '@/components/InfoNote';
import { color, font, space } from '@/theme/theme';
import type { EarnFooter as EarnFooterView } from '../earnView';

type Props = {
  footer: EarnFooterView;
  /** "Bonus: 37 of 100 in the last 5 days". Pinned above the button (or Try again) so it shows before every ad. Null with the bonus off. */
  bonusLine: string | null;
  onPress: () => void;
  /** "Why?": opens the sheet that explains why ad points cannot be sent. */
  onWhy: () => void;
};

/**
 * Pinned under the page: the bonus progress, then the one button (Watch an ad, or Try again) or the words that say
 * every ad in the window is used, then the rule about ad points with its "Why?" link.
 */
export function EarnFooter({ footer, bonusLine, onPress, onWhy }: Props) {
  return (
    <View style={styles.root}>
      {bonusLine !== null && (
        <Text style={styles.bonus} accessibilityLiveRegion="polite">
          {bonusLine}
        </Text>
      )}
      {footer.kind === 'capped' ? (
        <InfoNote icon="clock" text={footer.text} />
      ) : (
        <Button label={footer.label} accessibilityLabel={footer.accessibilityLabel} onPress={onPress} isBusy={footer.isBusy} isDisabled={footer.isDisabled} style={styles.button} />
      )}
      <View style={styles.ruleRow}>
        <Text style={styles.rule}>Points from ads stay with you and never expire.</Text>
        <Pressable onPress={onWhy} accessibilityRole="link" accessibilityLabel="Why points from ads cannot be sent" hitSlop={{ top: 12, bottom: 12, left: 8, right: 8 }}>
          <Text style={styles.why}>Why?</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 8, paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: space.footerBottom },
  bonus: { fontFamily: font.rowTitle, fontSize: 13, color: color.ink, textAlign: 'center' },
  button: { minHeight: 52 },
  ruleRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', columnGap: 5 },
  rule: { fontFamily: font.uiRegular, fontSize: 12.5, lineHeight: 18, color: color.inkMuted, textAlign: 'center' },
  why: { fontFamily: font.rowTitle, fontSize: 12.5, lineHeight: 18, color: color.primary, textDecorationLine: 'underline' },
});
