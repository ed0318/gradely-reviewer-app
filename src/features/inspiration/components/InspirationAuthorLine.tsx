import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { color, font } from '@/theme/theme';

/** A quote's author under the quote, when it has one. */
export function InspirationAuthorLine({ author }: { author: string | null | undefined }) {
  if (!author) return null;
  return (
    <Text maxFontSizeMultiplier={1.3} style={styles.author}>
      {author}
    </Text>
  );
}

const styles = StyleSheet.create({
  author: { marginTop: 8, fontFamily: font.eyebrow, fontSize: 15, lineHeight: 20, letterSpacing: 0.3, color: color.ink, textAlign: 'center' },
});
