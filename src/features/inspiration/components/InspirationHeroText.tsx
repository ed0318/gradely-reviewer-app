import React from 'react';
import { Text, useWindowDimensions } from 'react-native';
import { color, font } from '@/theme/theme';
import { pickInspirationTextSize } from '../pickInspirationTextSize';

type Props = { text: string };

/** The quote in the app's plain sans (Public Sans Medium, upright), stepped down by length and scaled to the window. Never sets fontWeight or fontStyle on the face. */
export function InspirationHeroText({ text }: Props) {
  const { width } = useWindowDimensions();
  const { fontSize, lineHeight } = pickInspirationTextSize(text.length, width);
  return (
    <Text accessibilityRole="header" maxFontSizeMultiplier={2} style={{ fontFamily: font.ui, fontSize, lineHeight, color: color.ink, textAlign: 'center' }}>
      {text}
    </Text>
  );
}
