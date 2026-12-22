import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * reviewer-adults-only AC2, AC3, AC8: the 18+ confirmation under Create account, and on the Log in tab, with Ed's words
 * (legal file section 9.3), the Terms and Privacy Policy as links, and no fixed height that large text could clip.
 */

const linking = vi.hoisted(() => ({ openURL: vi.fn(async () => true) }));
vi.mock('react-native', async () => ({ ...(await import('@/testing/reactNativeStub')), Linking: linking }));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));

const { allNamed, callComponent, textOf } = await import('@/testing/elementTree');
const { PRIVACY_URL, TERMS_URL } = await import('@/config/site');
const { SignUpAgeNote } = await import('../components/SignUpAgeNote');
const { LegalNote } = await import('../components/LegalNote');
const { LegalConfirmationLine } = await import('../components/LegalConfirmationLine');

/** Calls the thin note, then the shared line it hands its words to, so the whole sentence can be read. */
function renderNote(note: () => unknown) {
  const [line] = allNamed(note(), 'LegalConfirmationLine');
  return callComponent(LegalConfirmationLine, line.props) as { props: { children: unknown; style: unknown } };
}

beforeEach(() => vi.clearAllMocks());

describe('the sign-up line (AC2)', () => {
  it("says Ed's sentence word for word", () => {
    expect(textOf(renderNote(() => callComponent(SignUpAgeNote, {})))).toBe("By signing up, you confirm you're 18 or older and agree to the Terms and Privacy Policy.");
  });

  it('opens the Terms and the Privacy Policy, and both are links to a screen reader (AC8)', () => {
    const tree = renderNote(() => callComponent(SignUpAgeNote, {}));
    const links = allNamed(tree, 'Text').filter((text) => text.props.accessibilityRole === 'link');
    expect(links.map((link) => textOf(link))).toEqual(['Terms', 'Privacy Policy']);
    (links[0].props.onPress as () => void)();
    (links[1].props.onPress as () => void)();
    expect(linking.openURL.mock.calls).toEqual([[TERMS_URL], [PRIVACY_URL]]);
  });

  it('has no fixed height or line count, so the largest text size cannot clip it (AC8)', () => {
    const outer = renderNote(() => callComponent(SignUpAgeNote, {}));
    const styles = (outer.props.style as Array<Record<string, unknown> | undefined>).filter(Boolean) as Array<Record<string, unknown>>;
    for (const style of styles) expect(style).not.toHaveProperty('height');
    expect(outer.props).not.toHaveProperty('numberOfLines');
  });
});

describe('the Log in tab note (AC3)', () => {
  it('carries the 18+ confirmation too, because a first Google or Apple tap there makes an account', () => {
    expect(textOf(renderNote(() => callComponent(LegalNote, {})))).toBe("By continuing, you confirm you're 18 or older and agree to the Terms and Privacy Policy.");
  });
});
