import { afterEach, describe, expect, it, vi } from 'vitest';
import { SEASON_COLORS, THEME_NAMES, type ThemeName } from '@/theme/seasons';

// theme.ts reads Platform.OS for the font names; the reading style calls StyleSheet.create. Nothing else of the native side.
vi.mock('react-native', () => ({ Platform: { OS: 'ios' }, StyleSheet: { create: <T,>(styles: T) => styles } }));

afterEach(() => {
  vi.unstubAllEnvs();
});

/**
 * The tokens no season changes. `theme.ts` does not export its base, so they are written out here, and the test
 * "still match theme.ts" below fails if one of them moves, so this table can never go stale without a failure.
 */
const INVARIANT = {
  surface: '#FFFFFF',
  primary: '#123A63',
  primaryTint: '#E6EDF5',
  onPrimary: '#FFFFFF',
  fieldBorder: '#7E8897',
} as const;

/** WCAG 2.x relative luminance and contrast ratio of two #RRGGBB colours. */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((at) => {
      const channel = parseInt(hex.slice(at, at + 2), 16) / 255;
      return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

type Palette = typeof INVARIANT & (typeof SEASON_COLORS)[ThemeName];

/** Every pair on the exam take screen: what is drawn, on what, and the least it needs (4.5 for text, 3 for a control's edge or mark). */
const PAIRS: Array<{ name: string; foreground: keyof Palette; background: keyof Palette; needs: 4.5 | 3 }> = [
  { name: 'question, options, True/False, typed text', foreground: 'ink', background: 'surface', needs: 4.5 },
  { name: 'placeholder and quiet text', foreground: 'inkMuted', background: 'surface', needs: 4.5 },
  { name: 'option letter', foreground: 'inkMuted', background: 'paper', needs: 4.5 },
  { name: 'selected letter', foreground: 'onPrimary', background: 'primary', needs: 4.5 },
  { name: 'selected True/False label', foreground: 'primary', background: 'primaryTint', needs: 4.5 },
  { name: 'option, True/False, typed and Previous edge', foreground: 'fieldBorder', background: 'surface', needs: 3 },
  { name: 'the same edge on the page between options', foreground: 'fieldBorder', background: 'canvas', needs: 3 },
  { name: 'selected edge on the option', foreground: 'primary', background: 'surface', needs: 3 },
  { name: 'selected edge on the page', foreground: 'primary', background: 'canvas', needs: 3 },
  { name: 'Previous chevron', foreground: 'ink', background: 'surface', needs: 3 },
  { name: 'count, and the filled flag', foreground: 'headerInk', background: 'headerBg', needs: 4.5 },
  { name: 'Quit, exam line, timer and "/ total"', foreground: 'headerInkMuted', background: 'headerBg', needs: 4.5 },
  { name: 'outline flag, grid glyph and count pill edge', foreground: 'headerInkMuted', background: 'headerBg', needs: 3 },
];

describe('the exam take screen contrast, in every theme', () => {
  it('writes down the tokens no season changes, and they still match theme.ts', async () => {
    vi.resetModules();
    const { color } = await import('@/theme/theme');
    for (const [key, hex] of Object.entries(INVARIANT)) {
      expect(color[key as keyof typeof INVARIANT], key).toBe(hex);
    }
    expect(color.primary).toBe('#123A63');
    expect(color.fieldBorder).toBe('#7E8897');
  });

  it('no season replaces a token written down as unchanged', () => {
    for (const name of THEME_NAMES) {
      for (const key of Object.keys(INVARIANT)) {
        expect(Object.keys(SEASON_COLORS[name]), `${name} ${key}`).not.toContain(key);
      }
    }
  });

  for (const name of THEME_NAMES) {
    describe(name, () => {
      const palette = { ...INVARIANT, ...SEASON_COLORS[name] } as Palette;
      for (const pair of PAIRS) {
        it(`${pair.name}: ${pair.foreground} on ${pair.background} is at least ${pair.needs}:1`, () => {
          const ratio = contrast(palette[pair.foreground], palette[pair.background]);
          expect(ratio, `${name}: ${palette[pair.foreground]} on ${palette[pair.background]} = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(pair.needs);
        });
      }
    });
  }

  it('Christmas header: Quit, the exam line, the timer and the count read on #11402E (A4)', () => {
    const christmas = SEASON_COLORS.christmas;
    expect(christmas.headerBg).toBe('#11402E');
    expect(contrast(christmas.headerInkMuted, '#11402E')).toBeGreaterThanOrEqual(4.5);
    expect(contrast(christmas.headerInk, '#11402E')).toBeGreaterThanOrEqual(4.5);
  });

  it('the figures in the spec: the lowest text pair is 5.6:1 and the lowest control pair is 3.4:1', () => {
    let lowestText = Infinity;
    let lowestControl = Infinity;
    for (const name of THEME_NAMES) {
      const palette = { ...INVARIANT, ...SEASON_COLORS[name] } as Palette;
      for (const pair of PAIRS) {
        const ratio = contrast(palette[pair.foreground], palette[pair.background]);
        if (pair.needs === 4.5) lowestText = Math.min(lowestText, ratio);
        else lowestControl = Math.min(lowestControl, ratio);
      }
    }
    expect(lowestText).toBeGreaterThanOrEqual(5.6 - 0.05);
    expect(lowestControl).toBeGreaterThanOrEqual(3.4 - 0.05);
  });
});
