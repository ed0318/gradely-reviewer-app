/**
 * The monthly looks. One palette per theme for the tokens a season may change;
 * every other token (the red of "needs attention", the amber of a draft, the
 * green of "Saved", the navy that acts) stays in `theme.ts` and is the same in
 * all nine.
 *
 * Values come from docs/specs/seasonal-themes/themes.css. This file imports
 * nothing, so `theme.ts` can read it while it is still being evaluated.
 */

export type ThemeName =
  | 'classic'
  | 'newyear'
  | 'hearts'
  | 'movingup'
  | 'backtoschool'
  | 'wika'
  | 'teachers'
  | 'halloween'
  | 'christmas';

export const THEME_NAMES: readonly ThemeName[] = [
  'classic',
  'newyear',
  'hearts',
  'movingup',
  'backtoschool',
  'wika',
  'teachers',
  'halloween',
  'christmas',
];

/**
 * The theme a build asked for. Exact names only, ignoring case and stray
 * spaces: `xmas` or `December` is a typo, and a typo must not change how the
 * app looks, so anything unknown is the classic book.
 */
export function resolveThemeName(raw: string | undefined): ThemeName {
  const wanted = (raw ?? '').trim().toLowerCase();
  return THEME_NAMES.find((name) => name === wanted) ?? 'classic';
}

export type SeasonColors = {
  canvas: string;
  paper: string;
  field: string;
  ink: string;
  inkMuted: string;
  line: string;
  overlayDivider: string;
  rule: string;
  ruling: string;
  margin: string;
  headerBg: string;
  headerInk: string;
  headerInkMuted: string;
  headerEdge: string;
  tabBg: string;
  tabInk: string;
  tabActive: string;
  /** The Subscription plan card: dark in every theme, so its white text holds 4.5:1. Navy in the classic book and in the light-header theme. */
  planCardBg: string;
  /** The lighter wash of its two decorative circles. */
  planCardTint: string;
  /** The plan card's quieter text ("Does not expire", the struck price): a light tint of `planCardBg`, 4.5:1 on it. */
  planCardMuted: string;
};

/** How much white is mixed into the card colour for its quiet text. */
const MUTED_WHITE_SHARE = 0.65;

/**
 * A light tint of a dark #RRGGBB card colour, for text drawn on it: the colour
 * mixed with white, so it keeps the card's hue (a pale green on green) instead of
 * a stock blue-grey. The contrast test holds every theme to 4.5:1.
 */
export function lightTintOf(hex: string): string {
  const channel = (at: number) => {
    const value = parseInt(hex.slice(at, at + 2), 16);
    return Math.round(value + (255 - value) * MUTED_WHITE_SHARE)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${channel(1)}${channel(3)}${channel(5)}`.toUpperCase();
}

export const SEASON_COLORS: Record<ThemeName, SeasonColors> = {
  classic: {
    canvas: '#FFFFFF',
    paper: '#F2F5F9',
    field: '#F2F5F9',
    ink: '#172233',
    inkMuted: '#565E6C',
    line: '#D0DAE6',
    overlayDivider: '#D0DAE6',
    rule: '#E4EBF3',
    ruling: '#E4EBF3',
    margin: '#B0352B',
    headerBg: '#FFFFFF',
    headerInk: '#172233',
    headerInkMuted: '#565E6C',
    headerEdge: '#D0DAE6',
    tabBg: '#FFFFFF',
    tabInk: '#565E6C',
    tabActive: '#123A63',
    planCardBg: '#123A63',
    planCardTint: 'rgba(158, 190, 222, 0.16)',
    // Classic keeps the blue-grey it has always had on its navy card.
    planCardMuted: '#9EBEDE',
  },
  newyear: {
    canvas: '#F8FAFD',
    paper: '#EDF1F8',
    field: '#EDF1F8',
    ink: '#121C33',
    inkMuted: '#4F586B',
    line: '#CBD5E6',
    overlayDivider: '#CBD5E6',
    rule: '#E1E8F3',
    ruling: '#E1E8F3',
    margin: '#F2B632',
    headerBg: '#123A63',
    headerInk: '#FFFFFF',
    headerInkMuted: '#C7D4EA',
    headerEdge: '#F2B632',
    tabBg: '#FFFFFF',
    tabInk: '#4F586B',
    tabActive: '#332C84',
    planCardBg: '#123A63',
    planCardTint: 'rgba(199, 212, 234, 0.16)',
    planCardMuted: lightTintOf('#123A63'),
  },
  hearts: {
    canvas: '#FFF9FA',
    paper: '#FCEEF1',
    field: '#FCEEF1',
    ink: '#1B2440',
    inkMuted: '#55607A',
    line: '#EBCDD5',
    overlayDivider: '#EBCDD5',
    rule: '#F6E3E8',
    ruling: '#F6E3E8',
    margin: '#B83A62',
    headerBg: '#123A63',
    headerInk: '#FFFFFF',
    headerInkMuted: '#C7D4EA',
    headerEdge: '#B83A62',
    tabBg: '#FFFFFF',
    tabInk: '#55607A',
    tabActive: '#7C1F42',
    planCardBg: '#123A63',
    planCardTint: 'rgba(199, 212, 234, 0.16)',
    planCardMuted: lightTintOf('#123A63'),
  },
  movingup: {
    canvas: '#FFFDF7',
    paper: '#F5F1E4',
    field: '#F5F1E4',
    ink: '#1B2440',
    inkMuted: '#555E78',
    line: '#DDD5BC',
    overlayDivider: '#DDD5BC',
    rule: '#EEE9D6',
    ruling: '#EEE9D6',
    margin: '#E0A526',
    headerBg: '#E8F0F8',
    headerInk: '#123A63',
    headerInkMuted: '#46607E',
    headerEdge: '#E0A526',
    tabBg: '#FFFFFF',
    tabInk: '#555E78',
    tabActive: '#561C2E',
    planCardBg: '#123A63',
    planCardTint: 'rgba(158, 190, 222, 0.16)',
    planCardMuted: lightTintOf('#123A63'),
  },
  backtoschool: {
    canvas: '#F9FCFE',
    paper: '#EAF3F9',
    field: '#EAF3F9',
    ink: '#121C33',
    inkMuted: '#4A5A66',
    line: '#BFD7E6',
    overlayDivider: '#BFD7E6',
    rule: '#DDEBF4',
    ruling: '#DDEBF4',
    margin: '#FFC93C',
    headerBg: '#164E63',
    headerInk: '#FFFFFF',
    headerInkMuted: '#CFE6EE',
    headerEdge: '#FFC93C',
    tabBg: '#FFFFFF',
    tabInk: '#4A5A66',
    tabActive: '#0B4A5C',
    planCardBg: '#164E63',
    planCardTint: 'rgba(207, 230, 238, 0.16)',
    planCardMuted: lightTintOf('#164E63'),
  },
  wika: {
    canvas: '#FFFBF3',
    paper: '#F6ECDA',
    field: '#F6ECDA',
    ink: '#2B1D12',
    inkMuted: '#6A5646',
    line: '#E0CFB0',
    overlayDivider: '#E0CFB0',
    rule: '#F0E5D0',
    ruling: '#F0E5D0',
    margin: '#8A4B1F',
    headerBg: '#6B3A1E',
    headerInk: '#FFFFFF',
    headerInkMuted: '#F0DEC8',
    headerEdge: '#E0B060',
    tabBg: '#FFFFFF',
    tabInk: '#6A5646',
    tabActive: '#5A3012',
    planCardBg: '#6B3A1E',
    planCardTint: 'rgba(240, 222, 200, 0.16)',
    planCardMuted: lightTintOf('#6B3A1E'),
  },
  teachers: {
    canvas: '#FBFDF9',
    paper: '#EEF3EA',
    field: '#EEF3EA',
    ink: '#14261E',
    inkMuted: '#4C5E54',
    line: '#C9D8C9',
    overlayDivider: '#C9D8C9',
    rule: '#E3EDE2',
    ruling: '#E3EDE2',
    margin: '#B0352B',
    headerBg: '#24403A',
    headerInk: '#FFFFFF',
    headerInkMuted: '#D2E3DD',
    headerEdge: '#D9A441',
    tabBg: '#FFFFFF',
    tabInk: '#4C5E54',
    tabActive: '#5C3F00',
    planCardBg: '#24403A',
    planCardTint: 'rgba(210, 227, 221, 0.16)',
    planCardMuted: lightTintOf('#24403A'),
  },
  halloween: {
    canvas: '#FFFAF5',
    paper: '#F3ECF7',
    field: '#F3ECF7',
    ink: '#1E1330',
    inkMuted: '#5B4D6B',
    line: '#D8CBE6',
    overlayDivider: '#D8CBE6',
    rule: '#EAE2F2',
    ruling: '#EAE2F2',
    margin: '#8E6FD8',
    headerBg: '#2B1B4A',
    headerInk: '#FFFFFF',
    headerInkMuted: '#D9CCEB',
    headerEdge: '#F28C28',
    tabBg: '#FFFFFF',
    tabInk: '#5B4D6B',
    tabActive: '#6B2B00',
    planCardBg: '#2B1B4A',
    planCardTint: 'rgba(217, 204, 235, 0.16)',
    planCardMuted: lightTintOf('#2B1B4A'),
  },
  christmas: {
    canvas: '#FFFBF8',
    paper: '#F7EEEA',
    field: '#F7EEEA',
    ink: '#1F2A22',
    inkMuted: '#5A5F57',
    line: '#E3CFCB',
    overlayDivider: '#E3CFCB',
    rule: '#F1E5E1',
    ruling: '#F1E5E1',
    margin: '#B0243A',
    headerBg: '#11402E',
    headerInk: '#FFFFFF',
    headerInkMuted: '#D9E8DE',
    headerEdge: '#F2B632',
    tabBg: '#FFFFFF',
    tabInk: '#5A5F57',
    tabActive: '#124A2F',
    planCardBg: '#11402E',
    planCardTint: 'rgba(217, 232, 222, 0.16)',
    planCardMuted: lightTintOf('#11402E'),
  },
};

/** Whether the header is light or dark: it decides the status bar and which pills flip to white. */
export type HeaderTone = 'light' | 'dark';

export const HEADER_TONE: Record<ThemeName, HeaderTone> = {
  classic: 'light',
  newyear: 'dark',
  hearts: 'dark',
  movingup: 'light',
  backtoschool: 'dark',
  wika: 'dark',
  teachers: 'dark',
  halloween: 'dark',
  christmas: 'dark',
};

/**
 * Whether a pill is drawn white: navy and sheet pills sitting on a dark seasonal
 * header, where navy is 1.0 to 1.3:1 against it. A ghost pill keeps its look.
 */
export function pillDrawnWhite(onHeader: boolean, theme: ThemeName, tone: 'navy' | 'ghost' | 'sheet'): boolean {
  return onHeader && HEADER_TONE[theme] === 'dark' && tone !== 'ghost';
}

// Expo inlines EXPO_PUBLIC_* at bundle time, but only for this literal form: no
// destructuring and no `process.env[name]`. Never read it in app.config.js,
// app.json, eas.json or a package.json script: that would change the runtime
// fingerprint and strand the OTA.
export const ACTIVE_THEME: ThemeName = resolveThemeName(process.env.EXPO_PUBLIC_APP_THEME);
