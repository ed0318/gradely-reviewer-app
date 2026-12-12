import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Rect } from '../store';

/**
 * QA, T6 of docs/specs/reviewer-guide-and-tour.md: the step card (12 steps, Show me, the D17 note), Show me with a
 * screen reader, the dim's touch rules (double-tapping Show me), the return rule's edges (D18) and a `tour.json`
 * from the 8-step build (D11).
 */

const nav = vi.hoisted(() => ({ pathname: '/', isScreenReaderOn: false }));

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', async () => ({ ...(await import('@/testing/expoRouterStub')), usePathname: () => nav.pathname }));
vi.mock('expo-file-system', () => import('../../backup/__tests__/fakeFileSystem'));
vi.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }) }));
vi.mock('react-native-svg', () => ({ default: Object.assign(() => null, { displayName: 'Svg' }), Path: Object.assign(() => null, { displayName: 'Path' }) }));
vi.mock('react-native-reanimated', () => ({ default: { View: Object.assign(() => null, { displayName: 'AnimatedView' }) }, FadeIn: { duration: () => ({}) } }));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
const stand = (name: string) => Object.assign(() => null, { displayName: name });
vi.mock('../components/TourHandle', () => ({ TourHandle: stand('TourHandle') }));
vi.mock('../components/TourWelcomeCard', () => ({ TourWelcomeCard: stand('TourWelcomeCard') }));
vi.mock('../components/TourStepList', () => ({ TourStepList: stand('TourStepList') }));
vi.mock('../components/TourFinishedCard', () => ({ TourFinishedCard: stand('TourFinishedCard') }));
vi.mock('../components/TourSpotlight', () => ({ TourSpotlight: stand('TourSpotlight') }));
vi.mock('../hooks/useScreenReader', () => ({ useScreenReader: () => nav.isScreenReaderOn }));
vi.mock('../hooks/useTourProgress', () => ({ useTourProgress: () => null }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, callComponent, collectElements, textsIn } = await import('@/testing/elementTree');
const { AccessibilityInfo } = await import('react-native');
const fs = await import('../../backup/__tests__/fakeFileSystem');
const store = await import('../store');
const { useCardReturn } = await import('../hooks/useCardReturn');
const { RunningTour } = await import('../RunningTour');
const { TourStepCard } = await import('../components/TourStepCard');
const { TourSegments } = await import('../components/TourSegments');
const { TourSpotlightDim } = await import('../components/TourSpotlightDim');
const { TOUR_LENGTH, TOUR_MISSED_NOTE, TOUR_STEPS } = await import('../steps');

const TOUR_URI = 'file:///documents/tour.json';
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.mocked(AccessibilityInfo.announceForAccessibility).mockClear();
  fs.resetFakeFileSystem();
  await store.forgetTourOnPhone();
  nav.pathname = '/';
  nav.isScreenReaderOn = false;
});
afterEach(() => cleanupHooks());

const cardProps = (index: number, isMissed: boolean) => ({
  index,
  step: TOUR_STEPS[index],
  isDone: false,
  isMissed,
  screenReaderHint: null,
  onShowMe: vi.fn(),
  onClose: vi.fn(),
});

describe('the step card', () => {
  it('says STEP n OF 12, and its main button is Show me on every step (D14)', () => {
    for (const index of TOUR_STEPS.keys()) {
      const tree = callComponent(TourStepCard, cardProps(index, false));
      const header = allNamed(tree, 'TourCardHeader')[0];
      expect(header.props.label).toBe(`STEP ${index + 1} OF 12`);
      const texts = textsIn(tree);
      expect(texts).toContain('Show me');
      expect(texts).not.toContain('Open it');
      expect(texts).not.toContain(TOUR_MISSED_NOTE);
    }
    expect(textsIn(callComponent(TourStepCard, cardProps(TOUR_LENGTH - 1, false)))).toEqual(expect.arrayContaining(['Show me']));
  });

  it('shows the D17 note under the to-do only when Show me found nothing', () => {
    const texts = textsIn(callComponent(TourStepCard, cardProps(11, true)));
    expect(texts).toContain("It isn't on this screen right now. Follow the steps above.");
    const todoAt = texts.indexOf(TOUR_STEPS[11].todo[3]);
    expect(texts.indexOf(TOUR_MISSED_NOTE)).toBeGreaterThan(todoAt);
  });

  it('draws 12 segments and reads them as "Step n of 12"', () => {
    const segments = callComponent(TourSegments, { index: 2 }) as { props: { accessibilityLabel: string; children: unknown[] } };
    expect(segments.props.accessibilityLabel).toBe('Step 3 of 12');
    expect(segments.props.children).toHaveLength(12);
  });
});

describe('Show me with VoiceOver or TalkBack on', () => {
  function cardOnScreen() {
    const hook = renderHook(() => RunningTour({ firstName: 'Ana' }));
    const card = allNamed(hook.result, 'TourStepCard')[0];
    return { hook, card };
  }

  it('reads the link hint for the screen in front, and keeps the card: nothing dims, nothing moves', () => {
    nav.isScreenReaderOn = true;
    store.dispatchTour({ type: 'startManual', step: 1 });
    const { card } = cardOnScreen();
    expect(card.props.screenReaderHint).toBe('Tap Topics. Your topics and their questions are here.');
    (card.props.onShowMe as () => void)();
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Tap Topics. Your topics and their questions are here.');
    expect(store.getTour().mode).toBe('card');
  });

  it('reads Back first on a pushed screen that is not in the chain', () => {
    nav.isScreenReaderOn = true;
    nav.pathname = '/points/buy';
    store.dispatchTour({ type: 'startManual', step: 8 });
    const { card } = cardOnScreen();
    (card.props.onShowMe as () => void)();
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Tap Back. Go back first. The tour picks up from there.');
  });

  it('dims the screen when no screen reader is on', () => {
    store.dispatchTour({ type: 'startManual', step: 1 });
    const { card } = cardOnScreen();
    expect(card.props.screenReaderHint).toBeNull();
    (card.props.onShowMe as () => void)();
    expect(store.getTour().mode).toBe('spotlight');
    expect(AccessibilityInfo.announceForAccessibility).not.toHaveBeenCalled();
  });

  it('draws nothing on Send points and on an exam being taken (T-D6)', () => {
    store.dispatchTour({ type: 'startManual', step: 11 });
    for (const pathname of ['/points/send', '/exam/e1/take']) {
      nav.pathname = pathname;
      expect(renderHook(() => RunningTour({ firstName: 'Ana' })).result).toBeNull();
    }
  });
});

describe('the dim, and a quick second tap on Show me', () => {
  const hole: Rect = { x: 20, y: 300, width: 350, height: 60 };
  const panes = (tree: unknown) => allNamed(tree, 'Pressable');

  it('takes no touch while the control is still being found, so a second tap reaches the screen below', () => {
    const tree = callComponent(TourSpotlightDim, { hole: null, onBack: vi.fn() });
    expect(panes(tree)).toHaveLength(0);
    const svg = collectElements(tree).find((element) => element.props.pointerEvents === 'none');
    expect(svg).toBeDefined();
  });

  it('once lit, a second tap on Show me spot lands on a pane and brings the card back without the note', () => {
    store.dispatchTour({ type: 'startManual', step: 1 });
    store.dispatchTour({ type: 'showMe' });
    const tree = callComponent(TourSpotlightDim, { hole, onBack: () => store.dispatchTour({ type: 'expand' }) });
    expect(panes(tree)).toHaveLength(4);
    // Show me sits in the card at the foot of the screen: under the hole, so on the lower pane.
    (panes(tree)[1].props.onPress as () => void)();
    expect(store.getTour()).toMatchObject({ mode: 'card', missed: false, step: 1 });
  });
});

describe('the return rule (D18), edges', () => {
  function afterFinalTap(stepIndex: number, tappedOn: string) {
    store.dispatchTour({ type: 'startManual', step: stepIndex });
    store.dispatchTour({ type: 'showMe' });
    store.dispatchTour({ type: 'targetPressed' });
    let pathname = tappedOn;
    const hook = renderHook(() => useCardReturn(store.getTour(), TOUR_STEPS[stepIndex], pathname));
    return (next: string) => {
      pathname = next;
      hook.rerender();
      return store.getTour();
    };
  }

  it('step 12: Send opens with the tour hidden, and back on the Points tab the step 12 card is waiting', () => {
    const goTo = afterFinalTap(11, '/points');
    expect(goTo('/points/send').mode).toBe('handle');
    expect(goTo('/points')).toMatchObject({ mode: 'card', step: 11, missed: false });
  });

  it('step 10: Your data opens on Settings itself; the card waits until the person leaves and comes back', () => {
    const goTo = afterFinalTap(9, '/settings');
    expect(goTo('/settings').mode).toBe('handle');
    expect(goTo('/settings/backup').mode).toBe('handle');
    expect(goTo('/settings')).toMatchObject({ mode: 'card', step: 9 });
  });

  it('step 3: the card does not come back on the topic page, only on Topics or another tab', () => {
    const goTo = afterFinalTap(2, '/topic/t1');
    expect(goTo('/question/q1').mode).toBe('handle');
    expect(goTo('/topic/t1').mode).toBe('handle');
    expect(goTo('/topics')).toMatchObject({ mode: 'card', step: 2 });
  });

  it('a fallback tap on empty Topics (a dialog on the same tab) keeps the handle until the new topic opens and the person comes back', () => {
    const goTo = afterFinalTap(2, '/topics');
    expect(goTo('/topics').mode).toBe('handle');
    expect(goTo('/topic/new-topic').mode).toBe('handle');
    expect(goTo('/topics').mode).toBe('card');
  });

  it('still returns when the screen the tap opened is the first path the watch sees', () => {
    const goTo = afterFinalTap(10, '/points/buy');
    expect(goTo('/points')).toMatchObject({ mode: 'card', step: 10 });
  });

  it('the handle tapped by the person brings the card back at any time, on any screen', () => {
    const goTo = afterFinalTap(5, '/exams/e1');
    goTo('/exam/e1/results');
    store.dispatchTour({ type: 'expand' });
    expect(store.getTour()).toMatchObject({ mode: 'card', step: 5 });
  });
});

describe('a tour.json from the 8-step build (no length, D11)', () => {
  const restoreWith = async (file: object, progress: { topicCount: number; questionCount: number; examCount: number; hasStudyGoal: boolean }) => {
    fs.writeFakeFile(TOUR_URI, JSON.stringify(file));
    store.restoreTour(async () => false, async () => progress);
    await settle();
  };
  const empty = { topicCount: 0, questionCount: 0, examCount: 0, hasStudyGoal: false };
  const everything = { topicCount: 3, questionCount: 9, examCount: 2, hasStudyGoal: true };

  it('on a phone with nothing yet, resumes at step 1 with auto kept, and saves the new length at once', async () => {
    await restoreWith({ auto: true, step: 6 }, empty);
    expect(store.getTour()).toMatchObject({ running: true, auto: true, step: 0 });
    // On the step card at step 1, so the file says the welcome is behind this person (a reload must not welcome them again).
    expect(JSON.parse(fs.readFakeFile(TOUR_URI) ?? 'null')).toEqual({ auto: true, step: 0, length: 12, welcomed: true });
  });

  it('on a phone with every tick earned, resumes at step 1, never at the old index 6', async () => {
    await restoreWith({ auto: true, step: 6 }, everything);
    expect(store.getTour()).toMatchObject({ running: true, auto: true, step: 0 });
  });

  it('with topics and questions but no exam, resumes at New exam as a card', async () => {
    await restoreWith({ auto: true, step: 7 }, { ...empty, topicCount: 1, questionCount: 2 });
    expect(store.getTour()).toMatchObject({ running: true, auto: true, step: 4, mode: 'card' });
  });

  it('a skipped tour from the old build stays skipped', async () => {
    await restoreWith({ auto: false, step: 0 }, empty);
    expect(store.getTour().running).toBe(false);
  });
});
