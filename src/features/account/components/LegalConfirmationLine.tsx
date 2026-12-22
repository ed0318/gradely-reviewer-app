import React from 'react';
import { Linking, StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';
import { PRIVACY_URL, TERMS_URL } from '@/config/site';
import { color, font } from '@/theme/theme';

type Props = {
  /** The words before the links, ending in "agree to the". */
  lead: string;
  style?: StyleProp<TextStyle>;
};

/** One sentence that ends in links to the Terms and the Privacy Policy. Both stores want them reachable before an account is made. */
export function LegalConfirmationLine({ lead, style }: Props) {
  return (
    <Text style={[styles.text, style]}>
      {lead}{' '}
      <Text style={styles.link} accessibilityRole="link" onPress={() => void Linking.openURL(TERMS_URL)}>
        Terms
      </Text>{' '}
      and{' '}
      <Text style={styles.link} accessibilityRole="link" onPress={() => void Linking.openURL(PRIVACY_URL)}>
        Privacy Policy
      </Text>
      .
    </Text>
  );
}

const styles = StyleSheet.create({
  text: { textAlign: 'center', fontFamily: font.uiRegular, fontSize: 12, lineHeight: 17, color: color.inkMuted },
  link: { textDecorationLine: 'underline', color: color.ink },
});
