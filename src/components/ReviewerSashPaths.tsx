import React from 'react';
import { G, Path, Polygon } from 'react-native-svg';
import { color } from '@/theme/theme';

/** The ribbon's yellow, 7.87:1 against the navy lettering. */
const SASH_YELLOW = '#FFCF3F';
/** The thin darker line along both long sides of the sash. */
const SASH_EDGE = '#E5A91C';

/** Each letter of REVIEWER, outlined (cap height 100): its x offset in the word, and its path(s). */
const LETTERS: Array<{ x: number; paths: string[]; evenOdd?: boolean }> = [
  { x: 0, paths: ['M0 0H33C49 0 58 11 58 28C58 45 49 57 33 57H21V100H0ZM21 19V40H31C37 40 38 36 38 29.5C38 23 37 19 31 19Z', 'M28 52H50L58 100H35Z'], evenOdd: true },
  { x: 86, paths: ['M0 0H52V21H21V40H46V60H21V79H52V100H0Z'] },
  { x: 166, paths: ['M0 0H23L34 66L45 0H68L45 100H23Z'] },
  { x: 262, paths: ['M0 0H21V100H0Z'] },
  { x: 311, paths: ['M0 0H52V21H21V40H46V60H21V79H52V100H0Z'] },
  { x: 391, paths: ['M0 0H21L28 62L41 0H59L72 62L79 0H100L83 100H63L50 40L37 100H17Z'] },
  { x: 519, paths: ['M0 0H52V21H21V40H46V60H21V79H52V100H0Z'] },
  { x: 599, paths: ['M0 0H33C49 0 58 11 58 28C58 45 49 57 33 57H21V100H0ZM21 19V40H31C37 40 38 36 38 29.5C38 23 37 19 31 19Z', 'M28 52H50L58 100H35Z'], evenOdd: true },
];

/**
 * The sash across the top-right corner of the 1024 tile, as on gradely-admin's icon:
 * a yellow band with a darker line on each long side and REVIEWER in navy, edge to edge.
 * Drawn over the A. The caller clips it to the rounded tile.
 */
export function ReviewerSashPaths() {
  return (
    <>
      <Polygon points="337.55,0 586.45,0 1024,437.55 1024,686.45" fill={SASH_YELLOW} />
      <Polygon points="337.55,0 357.35,0 1024,666.65 1024,686.45" fill={SASH_EDGE} />
      <Polygon points="566.65,0 586.45,0 1024,437.55 1024,457.35" fill={SASH_EDGE} />
      <G transform="translate(745 283) rotate(45) scale(0.96) translate(-328.5 -50)" fill={color.primary}>
        {LETTERS.map(({ x, paths, evenOdd }) =>
          paths.map((d, index) => (
            <Path key={`${x}-${index}`} transform={`translate(${x} 0)`} d={d} fillRule={evenOdd && index === 0 ? 'evenodd' : undefined} />
          )),
        )}
      </G>
    </>
  );
}
