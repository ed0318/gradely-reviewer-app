import { afterEach, describe, expect, it, vi } from 'vitest';
import { THEME_NAMES } from '@/theme/seasons';

/**
 * reviewer-adults-only AC8: the 18+ line under Create account (and the Log in note, which shares it) is readable at
 * 4.5:1 in every season's theme. The colours are read from the drawn line and the sign-in page itself, not from a
 * table, so a restyle of either fails here. `seasons.test.ts` holds the palette; this holds what the line uses.
 */

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/layout/useLayout', () => ({ AUTH_FRAME: {}, useSystemInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
vi.mock('@/components/Paper', () => ({ Paper: () => null }));
vi.mock('@/components/season/SeasonPageBand', () => ({ SEASON_PAGE_BAND_CLEARANCE: 0, SeasonPageBand: () => null }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

/** WCAG 2.x contrast ratio of two #RRGGBB colours. */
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

type Styled = { props: { style?: unknown; accessibilityRole?: string } };
const colourOf = (style: unknown): string | undefined =>
  [style].flat(Infinity).reduce<string | undefined>((found, part) => (part && typeof part === 'object' && 'color' in part ? String(part.color) : found), undefined);
const backgroundOf = (style: unknown): string | undefined =>
  [style].flat(Infinity).reduce<string | undefined>((found, part) => (part && typeof part === 'object' && 'backgroundColor' in part ? String(part.backgroundColor) : found), undefined);

async function drawInTheme(theme: string) {
  vi.resetModules();
  vi.stubEnv('EXPO_PUBLIC_APP_THEME', theme);
  const { allNamed, callComponent } = await import('@/testing/elementTree');
  const { LegalConfirmationLine } = await import('../components/LegalConfirmationLine');
  const { SIGN_UP_AGE_LEAD } = await import('../components/SignUpAgeNote');
  const { AuthScreen } = await import('@/components/AuthScreen');

  const line = callComponent(LegalConfirmationLine, { lead: SIGN_UP_AGE_LEAD }) as Styled;
  const links = allNamed(line, 'Text').filter((text) => text.props.accessibilityRole === 'link') as Styled[];
  const page = callComponent(AuthScreen, { children: null }) as Styled;
  return { text: colourOf(line.props.style), links: links.map((link) => colourOf(link.props.style)), page: backgroundOf(page.props.style) };
}

describe('the 18+ line on the sign-in page (AC8)', () => {
  it.each(THEME_NAMES)('%s: the sentence and both links are 4.5:1 or more on the page', async (theme) => {
    const { text, links, page } = await drawInTheme(theme);

    expect(page).toMatch(/^#[0-9A-F]{6}$/i);
    expect(text).toMatch(/^#[0-9A-F]{6}$/i);
    expect(links).toHaveLength(2);
    expect(contrast(text!, page!), `sentence ${text} on ${page}`).toBeGreaterThanOrEqual(4.5);
    for (const link of links) expect(contrast(link!, page!), `link ${link} on ${page}`).toBeGreaterThanOrEqual(4.5);
  });
});
