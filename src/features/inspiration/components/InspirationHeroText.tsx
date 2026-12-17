import React from 'react';
import { Text, useWindowDimensions } from 'react-native';
import { color } from '@/theme/theme';
import { pickInspirationTextSize } from '../pickInspirationTextSize';

type Props = { text: string; fontFamily: string };

/** The quote in DM Serif Display Italic, stepped down by length and scaled to the window. Never sets fontWeight or fontStyle on the face. */
export function InspirationHeroText({ text, fontFamily }: Props) {
  const { width } = useWindowDimensions();
  const { fontSize, lineHeight } = pickInspirationTextSize(text.length, width);
  return (
    <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={{ fontFamily, fontSize, lineHeight, color: color.ink, textAlign: 'center' }}>
      {text}
    </Text>
  );
}
