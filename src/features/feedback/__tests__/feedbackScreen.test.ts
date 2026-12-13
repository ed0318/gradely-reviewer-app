import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Send feedback's screen and its parts (U-15, section 4, 5b copy): the Send button off under 3 characters and while
 * sending, the offline note and the mail-app link only after a send found no signal, the sent state, and the labels a
 * screen reader needs.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', async () => ({ ...(await import('@/testing/reactNativeStub')), Image: Object.assign(() => null, { displayName: 'Image' }) }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/theme/press', () => import('@/testing/themeStub'));
vi.mock('@/components/Button', () => import('@/testing/componentStubs'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/components/PushedScreenHeader', () => import('@/testing/componentStubs'));
vi.mock('@/components/Screen', () => import('@/testing/componentStubs'));
vi.mock('@/components/Segmented', () => import('@/testing/componentStubs'));
vi.mock('@/state/AccountProvider', () => ({ useSignedInSession: () => ({ profile: { email: 'ana.santos@example.com' } }) }));

const form = vi.hoisted(() => ({
  value: {} as Record<string, unknown>,
}));
vi.mock('@/features/feedback/hooks/useFeedbackForm', () => ({ useFeedbackForm: () => form.value }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { router } = await import('@/testing/expoRouterStub');
const { allNamed, callComponent, collectElements, textsIn, textOf } = await import('@/testing/elementTree');
const { default: FeedbackScreen } = await import('../../../../app/settings/feedback');
const { FeedbackFooter } = await import('../components/FeedbackFooter');
const { FeedbackMessageField } = await import('../components/FeedbackMessageField');
const { FeedbackOfflineNote } = await import('../components/FeedbackOfflineNote');
const { FeedbackSent } = await import('../components/FeedbackSent');
const { FeedbackScreenshotField } = await import('../components/FeedbackScreenshotField');

function setForm(overrides: Record<string, unknown> = {}) {
  form.value = {
    kind: 'problem',
    setKind: vi.fn(),
    message: '',
    setMessage: vi.fn(),
    screenshot: { screenshot: null, pick: vi.fn(), remove: vi.fn() },
    isSending: false,
    isOffline: false,
    reference: null,
    canSend: false,
    send: vi.fn(),
    writeFromMailApp: vi.fn(),
    ...overrides,
  };
}

const screen = () => renderHook(() => FeedbackScreen() as unknown).result;
const footerProps = () => allNamed(screen(), 'FeedbackFooter')[0].props as { canSend: boolean; isSending: boolean; showsMailLink: boolean };

beforeEach(() => {
  vi.clearAllMocks();
  setForm();
});
afterEach(() => cleanupHooks());

describe('the Send feedback screen', () => {
  it('has the 5b header, intro, kind label and the three kinds as a radio group', () => {
    const tree = screen();
    expect(allNamed(tree, 'PushedScreenHeader')[0].props).toMatchObject({ backLabel: 'Settings', eyebrow: 'HELP AND FEEDBACK', title: 'Send feedback' });
    expect(textsIn(tree)).toEqual(expect.arrayContaining(['Tell us what would make the Reviewer better, or what went wrong.', 'WHAT IS IT ABOUT?']));
    const segmented = allNamed(tree, 'Segmented')[0].props as { options: Array<{ label: string }>; role?: string };
    expect(segmented.options.map((option) => option.label)).toEqual(['An idea', 'A problem', 'A question']);
    expect(segmented.role ?? 'radio').toBe('radio');
  });

  it('says who we reply to', () => {
    expect(textsIn(screen()).join(' ')).toContain('We reply to ana.santos@example.com');
  });

  it('passes the form state to the footer: Send off under 3 characters', () => {
    setForm({ message: 'ab', canSend: false });
    expect(footerProps()).toMatchObject({ canSend: false, isSending: false, showsMailLink: false });
  });

  it('shows no offline note and no mail link before a send', () => {
    setForm({ message: 'The app is slow', canSend: true });
    expect(allNamed(screen(), 'FeedbackOfflineNote')).toHaveLength(0);
    expect(footerProps().showsMailLink).toBe(false);
  });

  it('after an offline send: the note shows and the mail link is offered, with the text still in the box', () => {
    setForm({ message: 'The app is slow', canSend: true, isOffline: true });
    const tree = screen();
    expect(allNamed(tree, 'FeedbackOfflineNote')).toHaveLength(1);
    expect(footerProps().showsMailLink).toBe(true);
    expect(allNamed(tree, 'FeedbackMessageField')[0].props.message).toBe('The app is slow');
  });

  it('offline with an empty box: no mail link (nothing to put in the email)', () => {
    setForm({ message: '   ', isOffline: true });
    expect(footerProps().showsMailLink).toBe(false);
  });

  it('once sent: only the Thank you state, and its button goes back to Settings', () => {
    setForm({ reference: 'RF-7K2Q9XAB' });
    const tree = screen();
    expect(allNamed(tree, 'FeedbackFooter')).toHaveLength(0);
    const sent = allNamed(tree, 'FeedbackSent')[0].props as { email: string; reference: string; onDone: () => void };
    expect(sent).toMatchObject({ email: 'ana.santos@example.com', reference: 'RF-7K2Q9XAB' });
    sent.onDone();
    expect(router.back).toHaveBeenCalledTimes(1);
  });
});

describe('FeedbackFooter', () => {
  const draw = (props: Partial<Parameters<typeof FeedbackFooter>[0]>) =>
    callComponent(FeedbackFooter, { canSend: true, isSending: false, showsMailLink: false, onSend: vi.fn(), onWriteFromMailApp: vi.fn(), ...props });

  it('is "Send to Reviewer", disabled when it cannot send', () => {
    const button = allNamed(draw({ canSend: false }), 'Button')[0].props;
    expect(button).toMatchObject({ label: 'Send to Reviewer', isDisabled: true, isBusy: false, accessibilityLabel: 'Send to Reviewer' });
  });

  it('while sending: busy, disabled, and read out as "Sending"', () => {
    const button = allNamed(draw({ canSend: false, isSending: true }), 'Button')[0].props;
    expect(button).toMatchObject({ isBusy: true, isDisabled: true, accessibilityLabel: 'Sending' });
  });

  it('the mail link reads "Or write from your email app instead", is a link, and opens the mail app', () => {
    const onWriteFromMailApp = vi.fn();
    const tree = draw({ showsMailLink: true, onWriteFromMailApp });
    expect(textsIn(tree)).toContain('Or write from your email app instead');
    const link = collectElements(tree).find((element) => element.props.accessibilityRole === 'link');
    (link?.props.onPress as () => void)();
    expect(onWriteFromMailApp).toHaveBeenCalledTimes(1);
  });
});

describe('FeedbackMessageField', () => {
  const draw = (kind: 'idea' | 'problem' | 'question', message = '') => callComponent(FeedbackMessageField, { kind, message, onChangeMessage: vi.fn() });

  it('heads the box with the prompt for the kind, and the box is labelled by it', () => {
    for (const [kind, prompt] of [['idea', 'WHAT WOULD HELP?'], ['problem', 'WHAT WENT WRONG?'], ['question', 'WHAT WOULD YOU LIKE TO KNOW?']] as const) {
      const tree = draw(kind);
      const label = allNamed(tree, 'Text').find((text) => textOf(text) === prompt);
      const input = allNamed(tree, 'TextInput')[0].props;
      expect(label?.props.nativeID).toBeDefined();
      expect(input.accessibilityLabelledBy).toBe(label?.props.nativeID);
    }
  });

  it('caps the box at 2000, with the placeholder and the 5b hint', () => {
    const tree = draw('problem');
    expect(allNamed(tree, 'TextInput')[0].props).toMatchObject({ maxLength: 2000, placeholder: 'Write it the way you would say it.', multiline: true });
    expect(textsIn(tree)).toContain("Please leave out other people's names and personal details.");
  });

  it('counts "{n} of 2000", capped at 1.4x text size', () => {
    const count = allNamed(draw('idea', 'Hello'), 'Text').find((text) => textOf(text) === '5 of 2000');
    expect(count?.props.maxFontSizeMultiplier).toBe(1.4);
  });
});

describe('FeedbackOfflineNote and FeedbackSent', () => {
  it('the offline note is a polite live region with the 5b words', () => {
    const tree = callComponent(FeedbackOfflineNote, {});
    expect(allNamed(tree, 'View')[0].props.accessibilityLiveRegion).toBe('polite');
    expect(textOf(allNamed(tree, 'Text')[0])).toBe('You are offline\nSending needs internet. What you wrote is kept here. Tap Send when you are back online.');
  });

  it('the sent state says Thank you as a header, names the email and the reference, and has Back to Settings', () => {
    const onDone = vi.fn();
    const tree = callComponent(FeedbackSent, { email: 'ana@example.com', reference: 'RF-1', onDone });
    const title = allNamed(tree, 'Text').find((text) => textOf(text) === 'Thank you');
    expect(title?.props.accessibilityRole).toBe('header');
    const words = textsIn(tree);
    expect(words).toContain('Your message reached the Reviewer team. If it needs an answer, we will write to ana@example.com.');
    expect(words).toContain('Reference RF-1');
    expect(words.join(' ')).not.toContain('We read every one');
    const button = allNamed(tree, 'Button')[0].props as { label: string; onPress: () => void };
    expect(button.label).toBe('Back to Settings');
    button.onPress();
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});

describe('FeedbackScreenshotField', () => {
  it('offers "Add a screenshot (optional)" as a button when there is none', () => {
    const onPick = vi.fn();
    const tree = callComponent(FeedbackScreenshotField, { screenshot: null, onPick, onRemove: vi.fn() });
    expect(textsIn(tree)[0]).toBe('Add a screenshot (optional)');
    const add = allNamed(tree, 'Pressable')[0].props as { accessibilityRole: string; onPress: () => void };
    expect(add.accessibilityRole).toBe('button');
    add.onPress();
    expect(onPick).toHaveBeenCalledTimes(1);
  });

  it('once added: "Screenshot added" and a "Remove the screenshot" button', () => {
    const onRemove = vi.fn();
    const tree = callComponent(FeedbackScreenshotField, { screenshot: { uri: 'file:///a.jpg', base64: 'x' }, onPick: vi.fn(), onRemove });
    expect(textsIn(tree)).toContain('Screenshot added');
    const remove = allNamed(tree, 'Pressable').find((element) => element.props.accessibilityLabel === 'Remove the screenshot');
    (remove?.props.onPress as () => void)();
    expect(onRemove).toHaveBeenCalledTimes(1);
  });
});
