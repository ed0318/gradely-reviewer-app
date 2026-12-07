import { afterEach, describe, expect, it, vi } from 'vitest';
import { ART_BY_THEME } from '../seasonArt';
import { HEADER_TONE, SEASON_COLORS, THEME_NAMES, lightTintOf, resolveThemeName, type ThemeName } from '../seasons';

// theme.ts reads `Platform.OS` for the font names and nothing else from the native side.
vi.mock('react-native', () => ({ Platform: { OS: 'ios' } }));

/** `color` as a build with this value of EXPO_PUBLIC_APP_THEME would see it. */
async function loadColor(raw: string | undefined) {
  vi.resetModules();
  if (raw === undefined) delete process.env.EXPO_PUBLIC_APP_THEME;
  else vi.stubEnv('EXPO_PUBLIC_APP_THEME', raw);
  return (await import('../theme')).color;
}

afterEach(() => {
  vi.unstubAllEnvs();
});

/** The classic book as it was before seasons, copied here so a change to it fails loudly. */
const CLASSIC_BEFORE_SEASONS = {
  canvas: '#FFFFFF',
  surface: '#FFFFFF',
  sheet: '#FFFFFF',
  paper: '#F2F5F9',
  ink: '#172233',
  inkMuted: '#565E6C',
  rule: '#E4EBF3',
  field: '#F2F5F9',
  line: '#D0DAE6',
  fieldBorder: '#7E8897',
  ruling: '#E4EBF3',
  margin: '#B0352B',
  primary: '#123A63',
  onPrimary: '#FFFFFF',
  primaryTint: '#E6EDF5',
  onNavyMuted: '#9EBEDE',
  clay: '#8A5A12',
  clayTint: '#FBF6EA',
  rust: '#B0352B',
  rustTint: '#F9ECEA',
  dangerInk: '#8A4436',
  dangerTintOff: '#EFD3CF',
  dangerInkOff: '#A0584A',
  ok: '#2F6B3A',
  okOnDark: '#6FD08C',
  chevron: '#848E9C',
  overlayDivider: '#D0DAE6',
  highlight: '#FFF0A6',
  ripple: 'rgba(18, 58, 99, 0.12)',
  rippleOnPrimary: 'rgba(255, 255, 255, 0.24)',
};

const CLASSIC_HEADER_AND_TABS = {
  headerBg: '#FFFFFF',
  headerInk: '#172233',
  headerInkMuted: '#565E6C',
  headerEdge: '#D0DAE6',
  tabBg: '#FFFFFF',
  tabInk: '#565E6C',
  tabActive: '#123A63',
  planCardBg: '#123A63',
  planCardTint: 'rgba(158, 190, 222, 0.16)',
  planCardMuted: '#9EBEDE',
};

const NEVER_THEMED = Object.keys(CLASSIC_BEFORE_SEASONS).filter(
  (key) => !(key in SEASON_COLORS.classic),
) as Array<keyof typeof CLASSIC_BEFORE_SEASONS>;

describe('resolveThemeName', () => {
  it.each(THEME_NAMES)('knows %s', (name) => {
    expect(resolveThemeName(name)).toBe(name);
  });

  it('ignores case and surrounding spaces', () => {
    expect(resolveThemeName('Christmas')).toBe('christmas');
    expect(resolveThemeName(' christmas ')).toBe('christmas');
    expect(resolveThemeName('HALLOWEEN\n')).toBe('halloween');
  });

  it.each([undefined, '', '   ', 'xmas', 'December', 'christmas2026', 'class ic', 'constructor', '__proto__'])(
    'falls back to classic for %j',
    (raw) => {
      expect(resolveThemeName(raw)).toBe('classic');
    },
  );
});

describe('color', () => {
  it.each([undefined, '', 'xmas', 'December'])('is the classic book when the theme is %j', async (raw) => {
    const color = await loadColor(raw);
    expect(color).toEqual({ ...CLASSIC_BEFORE_SEASONS, ...CLASSIC_HEADER_AND_TABS });
  });

  it.each(['christmas', 'Christmas', ' christmas '])('is Christmas when the theme is %j', async (raw) => {
    const color = await loadColor(raw);
    expect(color).toMatchObject(SEASON_COLORS.christmas);
    expect(color.headerBg).toBe('#11402E');
    expect(color.canvas).toBe('#FFFBF8');
  });

  it.each(THEME_NAMES)('leaves what carries meaning alone in %s', async (name) => {
    const color = await loadColor(name);
    for (const key of NEVER_THEMED) expect(color[key], key).toBe(CLASSIC_BEFORE_SEASONS[key]);
  });

  it('keeps Draft amber, Saved green and overdue red in Christmas', async () => {
    const color = await loadColor('christmas');
    expect(color.clay).toBe('#8A5A12');
    expect(color.ok).toBe('#2F6B3A');
    expect(color.rust).toBe('#B0352B');
    expect(color.highlight).toBe('#FFF0A6');
  });
});

describe('SEASON_COLORS', () => {
  it('has the same keys in every theme, none of them a never-themed one', () => {
    const keys = Object.keys(SEASON_COLORS.classic).sort();
    for (const name of THEME_NAMES) expect(Object.keys(SEASON_COLORS[name]).sort(), name).toEqual(keys);
    for (const key of NEVER_THEMED) expect(keys).not.toContain(key);
  });

  it('is exactly the classic book in classic', () => {
    expect(SEASON_COLORS.classic).toEqual(
      expect.objectContaining({
        canvas: CLASSIC_BEFORE_SEASONS.canvas,
        paper: CLASSIC_BEFORE_SEASONS.paper,
        field: CLASSIC_BEFORE_SEASONS.field,
        ink: CLASSIC_BEFORE_SEASONS.ink,
        inkMuted: CLASSIC_BEFORE_SEASONS.inkMuted,
        line: CLASSIC_BEFORE_SEASONS.line,
        overlayDivider: CLASSIC_BEFORE_SEASONS.overlayDivider,
        rule: CLASSIC_BEFORE_SEASONS.rule,
        ruling: CLASSIC_BEFORE_SEASONS.ruling,
        margin: CLASSIC_BEFORE_SEASONS.margin,
        ...CLASSIC_HEADER_AND_TABS,
      }),
    );
  });

  it('draws a dark header in every theme except classic and movingup', () => {
    for (const name of THEME_NAMES) {
      expect(HEADER_TONE[name], name).toBe(name === 'classic' || name === 'movingup' ? 'light' : 'dark');
    }
  });
});

/** WCAG 2.x contrast ratio of two #RRGGBB colours. */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const channel = parseInt(hex.slice(i, i + 2), 16) / 255;
      return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

describe('contrast, in every theme', () => {
  const { rust, ok, clay, primary, highlight } = CLASSIC_BEFORE_SEASONS;
  // [what is drawn, its colour, what it is drawn on, the least ratio the spec promises]
  const pairs: Array<[string, (c: (typeof SEASON_COLORS)['classic']) => [string, string], number]> = [
    ['ink on canvas', (c) => [c.ink, c.canvas], 14.4],
    ['inkMuted on canvas', (c) => [c.inkMuted, c.canvas], 6.0],
    ['inkMuted on paper', (c) => [c.inkMuted, c.paper], 5.6],
    ['headerInk on headerBg', (c) => [c.headerInk, c.headerBg], 9.1],
    ['headerInkMuted on headerBg', (c) => [c.headerInkMuted, c.headerBg], 5.6],
    ['tabInk on tabBg', (c) => [c.tabInk, c.tabBg], 6.3],
    ['rust on canvas', (c) => [rust, c.canvas], 5.9],
    ['rust on paper', (c) => [rust, c.paper], 5.3],
    ['ok on canvas', (c) => [ok, c.canvas], 6.1],
    ['ok on paper', (c) => [ok, c.paper], 5.5],
    ['clay on canvas', (c) => [clay, c.canvas], 5.7],
    ['clay on paper', (c) => [clay, c.paper], 5.0],
    ['navy on paper', (c) => [primary, c.paper], 9.9],
    ['ink on highlight', (c) => [c.ink, highlight], 12.9],
  ];

  it.each(pairs)('%s', (_label, pick, least) => {
    for (const name of THEME_NAMES) {
      const [fg, bg] = pick(SEASON_COLORS[name]);
      // The spec's table is rounded to one decimal.
      expect(contrast(fg, bg), `${name}: ${fg} on ${bg}`).toBeGreaterThanOrEqual(least - 0.05);
    }
  });

  it('keeps white and the muted navy text readable on the plan card', () => {
    for (const name of THEME_NAMES) {
      const { planCardBg } = SEASON_COLORS[name];
      expect(contrast('#FFFFFF', planCardBg), `${name} white`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(CLASSIC_BEFORE_SEASONS.onNavyMuted, planCardBg), `${name} onNavyMuted`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps the plan card quiet text readable, and classic exactly as it was', () => {
    expect(SEASON_COLORS.classic.planCardMuted).toBe(CLASSIC_BEFORE_SEASONS.onNavyMuted);
    for (const name of THEME_NAMES) {
      const { planCardBg, planCardMuted } = SEASON_COLORS[name];
      expect(planCardMuted, name).toBe(name === 'classic' ? '#9EBEDE' : lightTintOf(planCardBg));
      expect(contrast(planCardMuted, planCardBg), `${name} on the card`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps the active tab readable on its bar', () => {
    for (const name of THEME_NAMES) {
      const c = SEASON_COLORS[name];
      expect(contrast(c.tabActive, c.tabBg), name).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('season art', () => {
  const seasonal = THEME_NAMES.filter((name): name is Exclude<ThemeName, 'classic'> => name !== 'classic');

  it('has none for classic', () => {
    expect(ART_BY_THEME.classic).toBeNull();
  });

  it.each(seasonal)('%s has four drawings that follow the brief', (name) => {
    const art = ART_BY_THEME[name];
    expect(art).not.toBeNull();
    for (const kind of ['band', 'spot', 'pattern', 'corner'] as const) {
      const svg = art![kind];
      expect(svg.length, `${name} ${kind}`).toBeGreaterThan(0);
      expect(svg, `${name} ${kind}`).toContain('viewBox=');
      for (const banned of ['<text', '<image', 'style=', 'class=', '<style']) {
        expect(svg, `${name} ${kind} has ${banned}`).not.toContain(banned);
      }
    }
  });
});

describe('pillDrawnWhite', () => {
  it('turns navy and sheet pills white only on a dark seasonal header', async () => {
    const { pillDrawnWhite } = await import('../seasons');
    expect(pillDrawnWhite(true, 'christmas', 'navy')).toBe(true);
    expect(pillDrawnWhite(true, 'christmas', 'sheet')).toBe(true);
    expect(pillDrawnWhite(true, 'christmas', 'ghost')).toBe(false);
    expect(pillDrawnWhite(false, 'christmas', 'navy')).toBe(false);
    expect(pillDrawnWhite(true, 'movingup', 'navy')).toBe(false);
    expect(pillDrawnWhite(true, 'classic', 'navy')).toBe(false);
  });
});
