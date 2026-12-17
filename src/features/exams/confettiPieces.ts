import { color } from '@/theme/theme';

export type ConfettiPieceSpec = {
  id: number;
  /** Where it starts across the screen, 0 to 1. */
  startX: number;
  /** How far it drifts sideways while it falls, in points. */
  driftX: number;
  delayMs: number;
  durationMs: number;
  turns: number;
  size: number;
  isRound: boolean;
  fill: string;
};

const FILLS = [color.primary, color.highlight, color.ok, color.rust, color.onNavyMuted, color.clay];
export const CONFETTI_PIECE_COUNT = 40;

/** About forty pieces in the app's own colours, each with its own start, drift, delay and spin. Made once per burst. */
export function makeConfettiPieces(): ConfettiPieceSpec[] {
  return Array.from({ length: CONFETTI_PIECE_COUNT }, (_, id) => ({
    id,
    startX: Math.random(),
    driftX: (Math.random() - 0.5) * 120,
    delayMs: Math.random() * 500,
    durationMs: 1700 + Math.random() * 800,
    turns: 1 + Math.random() * 2,
    size: 8 + Math.random() * 6,
    isRound: id % 3 === 0,
    fill: FILLS[id % FILLS.length],
  }));
}
