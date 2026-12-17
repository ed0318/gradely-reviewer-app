/** Size and line height by how many characters are drawn, from the designer's spec (up to 70, 71 to 140, 141 to 200, over 200). */
const LADDER: Array<[number, number]> = [[36, 46], [30, 39], [26, 34], [22, 29]];

const REFERENCE_WIDTH = 390;
const roundToHalf = (value: number) => Math.round(value * 2) / 2;

/** The quote's size: stepped down for a longer text, and scaled by `min(1, width / 390)` so a 360 pt phone wraps as a 390 one does. */
export function pickInspirationTextSize(characterCount: number, windowWidth: number): { fontSize: number; lineHeight: number } {
  const row = characterCount <= 70 ? 0 : characterCount <= 140 ? 1 : characterCount <= 200 ? 2 : 3;
  const scale = Math.min(1, windowWidth / REFERENCE_WIDTH);
  const [fontSize, lineHeight] = LADDER[row];
  return { fontSize: roundToHalf(fontSize * scale), lineHeight: roundToHalf(lineHeight * scale) };
}
