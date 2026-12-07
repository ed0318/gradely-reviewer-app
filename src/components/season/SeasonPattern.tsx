import React from 'react';
import { StyleSheet } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { SEASON_ART } from '@/theme/seasonArt';

/** The tile is drawn 80 by 80. */
const TILE = 80;

/**
 * The tile's own markup, with the `<svg>` wrapper taken off so it can be laid
 * inside a `<pattern>`. Built once at load.
 */
function repeatingPage(tile: string): string {
  const inner = tile.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  return (
    '<svg xmlns="http://www.w3.org/2000/svg">' +
    `<defs><pattern id="season" x="0" y="0" width="${TILE}" height="${TILE}" patternUnits="userSpaceOnUse">${inner}</pattern></defs>` +
    '<rect x="0" y="0" width="100%" height="100%" fill="url(#season)"/>' +
    '</svg>'
  );
}

const PAGE = SEASON_ART ? repeatingPage(SEASON_ART.pattern) : null;

/**
 * The season's faint pattern across the page, one SVG for the whole screen. It is
 * drawn by `Paper`, under the ruling, and never takes a touch. Nothing for the
 * classic book.
 */
export function SeasonPattern() {
  if (!PAGE) return null;
  return <SvgXml xml={PAGE} width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none" />;
}
