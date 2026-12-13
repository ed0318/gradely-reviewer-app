import { Platform } from 'react-native';
import { ACTIVE_THEME, SEASON_COLORS } from './seasons';

/**
 * The class record book.
 *
 * White paper with pale-blue ledger lines, a red margin, and the logo's navy for
 * everything that acts. Red is kept for what needs the teacher's attention, and
 * the handwritten face (`font.hand`) only ever carries a remark — never a label
 * or a button.
 *
 * The token names predate this look and are kept, so every screen that reads
 * `color.surface` or `color.rule` picked it up without being touched.
 *
 * `BASE` is the classic book. In a seasonal build (`EXPO_PUBLIC_APP_THEME`, see
 * `seasons.ts`) the keys a season may change are replaced at load, once, so
 * every screen that reads `color` is themed without being touched. The rest,
 * the red, amber and green that carry meaning and the navy that acts, are never
 * replaced.
 */
const BASE = {
  /** The page. */
  canvas: '#FFFFFF',
  /** Cards and rows sit on the page as ruled boxes, so they are white too. */
  surface: '#FFFFFF',
  /** Sheets and dialogs. */
  sheet: '#FFFFFF',
  /** Header rows, input fills, tracks. */
  paper: '#F2F5F9',
  ink: '#172233',
  inkMuted: '#565E6C',
  /** Hairline dividers inside a card, and light fills. */
  rule: '#E4EBF3',
  /** Input and control fills. */
  field: '#F2F5F9',
  /** The ledger line: every card, table and divider. */
  line: '#D0DAE6',
  /**
   * The edge of a text field or a picker that looks like one. The ledger line
   * is 1.4:1 on white, too faint to show where a field is; this is 3.6:1
   * (3.3:1 against the field fill), past the 3:1 WCAG asks of a control.
   */
  fieldBorder: '#7E8897',
  /** The faint ruling behind a page. */
  ruling: '#E4EBF3',
  /** The red margin line down the left of the page. */
  margin: '#B0352B',
  primary: '#123A63',
  onPrimary: '#FFFFFF',
  primaryTint: '#E6EDF5',
  onNavyMuted: '#9EBEDE',
  clay: '#8A5A12',
  clayTint: '#FBF6EA',
  rust: '#B0352B',
  rustTint: '#F9ECEA',
  /** Body text on a red-tinted card: a warning's words, 6.2:1 on `rustTint`. */
  dangerInk: '#8A4436',
  /** A destructive button that cannot be pressed yet. */
  dangerTintOff: '#EFD3CF',
  /** Its label: 3.7:1 on `dangerTintOff`, readable but plainly not ready. */
  dangerInkOff: '#A0584A',
  /** "Saved": the one green in the book, 6.4:1 on white. */
  ok: '#2F6B3A',
  /**
   * Green on the camera's dark scrim, for the corner brackets and hint border once
   * the sheet is found: 9.6:1 on `#0E1624`, where `ok` is 2.8:1 (below the 3:1
   * a component needs). The camera overlay only; everywhere else green means Saved.
   */
  okOnDark: '#6FD08C',
  /** Disclosure chevrons: 3.3:1 on white, the 3:1 WCAG asks of a control's mark. */
  chevron: '#848E9C',
  overlayDivider: '#D0DAE6',
  /** A highlighter pass over the row being worked on. */
  highlight: '#FFF0A6',
  /** Android's press ripple on white and on the page. */
  ripple: 'rgba(18, 58, 99, 0.12)',
  /** The same on navy. */
  rippleOnPrimary: 'rgba(255, 255, 255, 0.24)',
  /** A tab's header, the band it is ruled off with, and its text. White and ink in the classic book. */
  headerBg: '#FFFFFF',
  headerInk: '#172233',
  headerInkMuted: '#565E6C',
  headerEdge: '#D0DAE6',
  /** The tab bar and its labels; the open tab is `tabActive`. */
  tabBg: '#FFFFFF',
  tabInk: '#565E6C',
  tabActive: '#123A63',
  /** The plan card on Subscription and the wash of its circles; seasons colour them. */
  planCardBg: '#123A63',
  planCardTint: 'rgba(158, 190, 222, 0.16)',
  /** Quiet text on the plan card; seasons tint it from the card colour. */
  planCardMuted: '#9EBEDE',
} as const;

export const color = { ...BASE, ...SEASON_COLORS[ACTIVE_THEME] } as const;

export const radius = { card: 8, field: 6, sheet: 16, pill: 999, tile: 8 } as const;

/**
 * `footerBottom`: the gap under a pinned footer button, on top of whatever the system already takes.
 *
 * Android: 12. `Screen` adds the real navigation-bar inset to pushed screens, so a footer needs only
 * this much of its own. iOS: 26. Nothing adds the home-indicator inset there (`useSystemInsets` is 0),
 * so the gap has to clear the 34 pt indicator zone itself, as gradely-app's footers do.
 * Anything absolutely positioned takes its bottom offset from `useFloatingBottom`, never from a number.
 */
export const space = { gutter: 20, gap: 12, section: 22, footerBottom: Platform.OS === 'ios' ? 26 : 12 } as const;

/**
 * A face built into the app by expo-font's config plugin (app.json), so it is
 * there before the first frame and nothing waits on loading it. The two
 * platforms name an embedded font differently: Android by its file name
 * (`ZillaSlab_700Bold.ttf` → `ZillaSlab_700Bold`), iOS by the PostScript name
 * inside the file (`ZillaSlab-Bold`). Each token carries both.
 */
const face = (file: string, postScript: string) => (Platform.OS === 'ios' ? postScript : file);

export const font = {
  /** The logo's wordmark. Nothing else is set in it. */
  brand: face('BricolageGrotesque_600SemiBold', 'BricolageGrotesque-SemiBold'),
  title: face('ZillaSlab_700Bold', 'ZillaSlab-Bold'),
  sheetTitle: face('ZillaSlab_700Bold', 'ZillaSlab-Bold'),
  heading: face('ZillaSlab_600SemiBold', 'ZillaSlab-SemiBold'),
  rowTitle: face('PublicSans_600SemiBold', 'PublicSans-SemiBold'),
  rowSubtitle: face('PublicSans_400Regular', 'PublicSans-Regular'),
  eyebrow: face('PublicSans_600SemiBold', 'PublicSans-SemiBold'),
  mono: face('JetBrainsMono_500Medium', 'JetBrainsMono-Medium'),
  monoStrong: face('JetBrainsMono_600SemiBold', 'JetBrainsMono-SemiBold'),
  ui: face('PublicSans_500Medium', 'PublicSans-Medium'),
  uiRegular: face('PublicSans_400Regular', 'PublicSans-Regular'),
  uiItalic: face('PublicSans_400Regular_Italic', 'PublicSans-Italic'),
  uiBold: face('PublicSans_700Bold', 'PublicSans-Bold'),
  /** A teacher's remark in the margin. Remarks only. */
  hand: face('Kalam_400Regular', 'Kalam-Regular'),
} as const;
