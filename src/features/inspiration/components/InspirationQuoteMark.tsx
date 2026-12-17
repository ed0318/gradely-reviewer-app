import React from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { INSPIRATION_QUOTE_MARK_XML } from '../inspirationArtXml';
import { INSPIRATION_GOLD } from '../inspirationPalette';

/** The opening quote mark above the quote. Decoration, never read out. */
export function InspirationQuoteMark() {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ alignSelf: 'center' }}>
      <SvgXml xml={INSPIRATION_QUOTE_MARK_XML} width={46} height={34} color={INSPIRATION_GOLD} />
    </View>
  );
}
