import React from 'react';
import { View, useWindowDimensions } from 'react-native';
import { SvgXml } from 'react-native-svg';

type Props = {
  xml: string;
  /** The file's own size, so it is drawn at the window's width with the same shape. */
  fileWidth: number;
  fileHeight: number;
  /** Where it sits: top-anchored art at `top`, bottom-anchored at `bottom`, always full width. */
  edge: { top: number } | { bottom: number };
};

/** One piece of the designer's art, full width, anchored to an edge. Decoration: hidden from a screen reader and ignores touches. */
export function InspirationArt({ xml, fileWidth, fileHeight, edge }: Props) {
  const { width } = useWindowDimensions();
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[{ position: 'absolute', left: 0, right: 0 }, edge]}>
      <SvgXml xml={xml} width={width} height={(width * fileHeight) / fileWidth} />
    </View>
  );
}
