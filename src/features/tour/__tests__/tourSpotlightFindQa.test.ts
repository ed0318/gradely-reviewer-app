import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TargetId } from '../steps';

/**
 * QA, T6 of docs/specs/reviewer-guide-and-tour.md: the spotlight finding its control on the screen in front.
 * `TourTargetView` (the wrapper) and `TourSpotlight` run in the hook harness under fake timers; each wrapper's
 * native view is a fake whose `measureInWindow` answers from where the control is drawn, at once or later.
 */

const nav = vi.hoisted(() => ({ pathname: '/' }));

vi.mock('react', async (importOriginal) => {
  const { harnessHooks } = await import('@/testing/hookHarness');
  return {
    ...(await importOriginal<typeof import('react')>()),
    ...harnessHooks,
    // TourTargetView reads its screen's scroll view from context; these screens give none.
    useContext: () => null,
    // The store's rect hook passes a new subscribe function on every render. The harness renders synchronously
    // inside the store's listener loop, so re-subscribing there would add to the Set being walked and never end
    // (React renders later, so the app is not affected). Here each hook subscribes once; every store subscribe is
    // the same Set, so nothing else changes. As in React, a change that leaves the snapshot equal renders nothing.
    useSyncExternalStore: <T>(subscribe: (listener: () => void) => () => void, getSnapshot: () => T): T => {
      const [, bump] = harnessHooks.useState(0);
      const latest = harnessHooks.useRef({ getSnapshot, seen: getSnapshot() });
      latest.current.getSnapshot = getSnapshot;
      latest.current.seen = getSnapshot();
      harnessHooks.useEffect(
        () =>
          subscribe(() => {
            if (Object.is(latest.current.getSnapshot(), latest.current.seen)) return;
            bump((count: number) => count + 1);
          }),
        [],
      );
      return latest.current.seen;
    },
  };
});
vi.mock('react-native', async () => ({ ...(await import('@/testing/reactNativeStub')), Dimensions: { get: () => ({ width: 390, height: 844 }) } }));
vi.mock('expo-router', async () => ({ ...(await import('@/testing/expoRouterStub')), usePathname: () => nav.pathname }));
vi.mock('expo-file-system', () => import('../../backup/__tests__/fakeFileSystem'));
vi.mock('react-native-reanimated', () => ({ default: { View: Object.assign(() => null, { displayName: 'AnimatedView' }) }, FadeIn: { duration: () => ({}) } }));
vi.mock('../components/TourSpotlightDim', () => ({ TourSpotlightDim: Object.assign(() => null, { displayName: 'TourSpotlightDim' }) }));
vi.mock('../components/TourSpotlightBubble', () => ({ TourSpotlightBubble: Object.assign(() => null, { displayName: 'TourSpotlightBubble' }) }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed } = await import('@/testing/elementTree');
const { resetFakeFileSystem } = await import('../../backup/__tests__/fakeFileSystem');
const store = await import('../store');
const { TourTargetView } = await import('../TourTargetView');
const { TourSpotlight, FIND_TIMEOUT_MS } = await import('../components/TourSpotlight');

type Place = { x: number; y: number; width: number; height: number };
type Measured = (x: number, y: number, width: number, height: number) => void;

/** A wrapper on screen: where its control is drawn, and whether the phone answers a measure at once or later. */
function mountTarget(id: TargetId, place: Place, options: { isAnswerLate?: boolean } = {}) {
  const drawn = { ...place };
  const late: Measured[] = [];
  const fakeView = {
    measureInWindow: (answer: Measured) => {
      if (options.isAnswerLate) late.push(answer);
      else answer(drawn.x, drawn.y, drawn.width, drawn.height);
    },
  };
  const hook = renderHook(() => TourTargetView({ id, isFocused: true, children: null }));
  const view = () => hook.result as unknown as { props: { ref: { current: unknown }; onTouchEnd?: () => void; onLayout: (event: unknown) => void } };
  // The native view is attached after the first render, as React attaches a ref; then it lays out.
  view().props.ref.current = fakeView;
  view().props.onLayout({ nativeEvent: { layout: { x: 0, y: drawn.y, width: drawn.width, height: drawn.height } } });
  return {
    hook,
    view,
    /** The control is now drawn somewhere else, without its own wrapper laying out again (something above it grew). */
    moveWithoutLayout: (next: Partial<Place>) => Object.assign(drawn, next),
    /** The phone answers the measures it was asked for. */
    answerLate: () => late.splice(0).forEach((answer) => answer(drawn.x, drawn.y, drawn.width, drawn.height)),
  };
}

/** Where the store says a target is: what the spotlight cuts its hole from. */
function rectOf(id: TargetId) {
  const probe = renderHook(() => store.useTargetRect(id));
  return () => {
    probe.rerender();
    return probe.result;
  };
}

function mountSpotlight() {
  const hook = renderHook(() => TourSpotlight());
  return {
    rerender: () => hook.rerender(),
    bubbleHint: () => (allNamed(hook.result, 'TourSpotlightBubble')[0]?.props.hint as { title: string } | undefined)?.title ?? null,
    hole: () => allNamed(hook.result, 'TourSpotlightDim')[0]?.props.hole ?? null,
  };
}

function goTo(pathname: string, ...rendered: Array<{ rerender: () => void } | { hook: { rerender: () => void } }>) {
  nav.pathname = pathname;
  for (const item of rendered) ('hook' in item ? item.hook : item).rerender();
}

const ON_SCREEN: Place = { x: 20, y: 500, width: 350, height: 60 };
const ALL_TARGETS: TargetId[] = ['header.points', 'tab.exams', 'points.buy', 'points.send', 'topics.firstRow', 'topics.emptyNew', 'topic.flashcards', 'topic.addQuestion', 'exams.emptyNew', 'progress.newExam'];

beforeEach(async () => {
  vi.useFakeTimers();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  resetFakeFileSystem();
  await store.forgetTourOnPhone();
  for (const id of ALL_TARGETS) store.setTargetRect(id, null);
  store.setTabBarHeight(0);
  nav.pathname = '/';
});
afterEach(() => {
  cleanupHooks();
  vi.useRealTimers();
});

function showMe(stepIndex: number, pathname: string) {
  nav.pathname = pathname;
  store.dispatchTour({ type: 'startManual', step: stepIndex });
  store.dispatchTour({ type: 'showMe' });
}

describe('a control that never turns up (D17)', () => {
  it('W2: a control that never reports gives the card back with the missed note at 2 s, never leaving a dim screen', () => {
    showMe(11, '/points');
    mountSpotlight();
    vi.advanceTimersByTime(FIND_TIMEOUT_MS - 1);
    expect(store.getTour().mode).toBe('spotlight');
    vi.advanceTimersByTime(1);
    expect(store.getTour()).toMatchObject({ mode: 'card', missed: true, step: 11 });
  });

  it('treats a control measured outside the window as missing', () => {
    showMe(11, '/points');
    mountSpotlight();
    mountTarget('points.send', { x: 20, y: 900, width: 350, height: 60 });
    vi.advanceTimersByTime(FIND_TIMEOUT_MS);
    expect(store.getTour()).toMatchObject({ mode: 'card', missed: true });
  });

  it('W2: a control that first reports at 1.9 s is lit, with no missed note', () => {
    showMe(11, '/points');
    const spotlight = mountSpotlight();
    vi.advanceTimersByTime(FIND_TIMEOUT_MS - 100);
    mountTarget('points.send', ON_SCREEN);
    spotlight.rerender();
    vi.advanceTimersByTime(FIND_TIMEOUT_MS * 3);
    expect(store.getTour()).toMatchObject({ mode: 'spotlight', missed: false });
    expect(spotlight.bubbleHint()).toBe('Tap Send points');
  });

  it('gives the card back when the lit control goes away (a list that reloads) and does not come back', () => {
    showMe(11, '/points');
    const spotlight = mountSpotlight();
    const send = mountTarget('points.send', ON_SCREEN);
    spotlight.rerender();
    expect(spotlight.hole()).not.toBeNull();
    send.hook.unmount();
    spotlight.rerender();
    vi.advanceTimersByTime(FIND_TIMEOUT_MS);
    expect(store.getTour()).toMatchObject({ mode: 'card', missed: true });
  });
});

describe('the find time starts again for each link in a chain', () => {
  it('step 12: a slow Points screen is not blamed for the time the header pill link was lit', () => {
    showMe(11, '/');
    const spotlight = mountSpotlight();
    const tab = mountTarget('header.points', { x: 250, y: 40, width: 70, height: 32 });
    spotlight.rerender();
    expect(spotlight.bubbleHint()).toBe('Tap your points');
    vi.advanceTimersByTime(FIND_TIMEOUT_MS - 50);
    // The person taps the lit points pill; Points opens and its rows take a moment to mount.
    goTo('/points', tab, spotlight);
    vi.advanceTimersByTime(FIND_TIMEOUT_MS - 100);
    expect(store.getTour().mode).toBe('spotlight');
    mountTarget('points.send', ON_SCREEN);
    spotlight.rerender();
    vi.advanceTimersByTime(FIND_TIMEOUT_MS * 2);
    expect(store.getTour()).toMatchObject({ mode: 'spotlight', missed: false });
    expect(spotlight.bubbleHint()).toBe('Tap Send points');
  });

  it('a tap on the lit pill does not end the chain; only the final control does', () => {
    showMe(11, '/');
    mountSpotlight();
    const tab = mountTarget('header.points', { x: 250, y: 40, width: 70, height: 32 });
    expect(tab.view().props.onTouchEnd).toBeUndefined();
    goTo('/points', tab);
    const send = mountTarget('points.send', ON_SCREEN);
    send.view().props.onTouchEnd?.();
    expect(store.getTour()).toMatchObject({ mode: 'handle', returns: true });
  });
});

describe('fallbacks: whichever of the two is on screen is lit (D15)', () => {
  it('empty Topics: step 3 lights the empty state New topic with its own hint, and a tap on it ends the chain', () => {
    showMe(2, '/topics');
    const spotlight = mountSpotlight();
    const pill = mountTarget('topics.emptyNew', ON_SCREEN);
    spotlight.rerender();
    expect(spotlight.bubbleHint()).toBe('Tap New topic');
    pill.view().props.onTouchEnd?.();
    expect(store.getTour()).toMatchObject({ mode: 'handle', returns: true });
  });

  it('Topics with a topic: a tap on the first row only moves the chain on', () => {
    showMe(2, '/topics');
    mountSpotlight();
    const row = mountTarget('topics.firstRow', ON_SCREEN);
    expect(row.view().props.onTouchEnd).toBeUndefined();
  });

  it('empty Exams: step 6 lights No exams yet New exam', () => {
    showMe(5, '/exams');
    const spotlight = mountSpotlight();
    mountTarget('exams.emptyNew', ON_SCREEN);
    spotlight.rerender();
    expect(spotlight.bubbleHint()).toBe('Tap New exam');
  });

  it('empty Weak spots: step 8 lights the No scores yet New exam', () => {
    showMe(7, '/progress');
    const spotlight = mountSpotlight();
    mountTarget('progress.newExam', ON_SCREEN);
    spotlight.rerender();
    expect(spotlight.bubbleHint()).toBe('Tap New exam');
  });

  it('a topic with no questions: step 7 lights Add question with "Add a question first"', () => {
    showMe(6, '/topic/t1');
    const spotlight = mountSpotlight();
    mountTarget('topic.addQuestion', { x: 300, y: 700, width: 60, height: 60 });
    spotlight.rerender();
    expect(spotlight.bubbleHint()).toBe('Add a question first');
  });

  it('a topic with questions shows both; step 7 lights Study with flashcards, not Add question', () => {
    showMe(6, '/topic/t1');
    const spotlight = mountSpotlight();
    mountTarget('topic.addQuestion', { x: 300, y: 700, width: 60, height: 60 });
    mountTarget('topic.flashcards', { x: 20, y: 300, width: 350, height: 48 });
    spotlight.rerender();
    expect(spotlight.bubbleHint()).toBe('Tap Study with flashcards');
  });
});

describe('double-tapping Show me', () => {
  it('opens one spotlight and gives the card back once, with one note', () => {
    showMe(11, '/points');
    store.dispatchTour({ type: 'showMe' });
    const spotlight = mountSpotlight();
    vi.advanceTimersByTime(FIND_TIMEOUT_MS);
    expect(store.getTour()).toMatchObject({ mode: 'card', missed: true });
    spotlight.rerender();
    vi.advanceTimersByTime(FIND_TIMEOUT_MS * 2);
    expect(store.getTour()).toMatchObject({ mode: 'card', missed: true, step: 11 });
  });
});

describe('loose end (a): the Points screen, right after it first mounts', () => {
  // FINDING (QA 12 Dec, minor): a measure the phone answers after the wrapper stopped wanting it writes a rect
  // nobody clears. The next Show me for that control starts from a stale hole. TourTargetView.tsx:43-52 sets the
  // rect without checking the wrapper still wants it.
  it('a measure answered after the tap that ended the chain leaves no rect behind', () => {
    showMe(11, '/points');
    const spotlight = mountSpotlight();
    const send = mountTarget('points.send', ON_SCREEN, { isAnswerLate: true });
    vi.advanceTimersByTime(750);
    send.answerLate();
    spotlight.rerender();
    // A last measure is in flight when the person taps Send points.
    send.view().props.onLayout({ nativeEvent: { layout: { x: 0, y: 500, width: 350, height: 60 } } });
    store.dispatchTour({ type: 'targetPressed' });
    send.hook.rerender();
    send.answerLate();
    expect(rectOf('points.send')()).toBeNull();
  });

  // FINDING (QA 12 Dec, major for the tour): the wrapper measures at 0, 150, 400 and 750 ms and on its own
  // onLayout. On a first visit the Points balance card gains its "You can send up to …" line when the server
  // answers (often after 750 ms), which pushes the Send points row down without the row's wrapper laying out
  // again (its place inside the card is unchanged). The hole stays where the row was. TourTargetView.tsx:54-63.
  it('follows Send points down when the balance card above it grows after the last measure', () => {
    showMe(11, '/points');
    const spotlight = mountSpotlight();
    const send = mountTarget('points.send', ON_SCREEN);
    spotlight.rerender();
    vi.advanceTimersByTime(1000);
    send.moveWithoutLayout({ y: ON_SCREEN.y + 20 });
    vi.advanceTimersByTime(FIND_TIMEOUT_MS);
    expect(rectOf('points.send')()?.y).toBe(ON_SCREEN.y + 20);
  });
});

describe('W3 (code review): a control behind the tab bar', () => {
  // FINDING (QA 12 Dec, minor): isTargetOnScreen checks only the window, so on a short phone a row drawn under the
  // tab bar is "lit": the hole sits over the bar, and a tap there hits the Points tab (which scrolls to top), not
  // the row. Expected: it counts as missing (D17 note), like one outside the window.
  it('counts a row whose centre is under the tab bar as missing on a tab', () => {
    store.setTabBarHeight(83);
    showMe(4, '/exams');
    const spotlight = mountSpotlight();
    mountTarget('exams.new', { x: 20, y: 790, width: 350, height: 40 });
    spotlight.rerender();
    expect(spotlight.hole()).toBeNull();
    vi.advanceTimersByTime(FIND_TIMEOUT_MS);
    expect(store.getTour()).toMatchObject({ mode: 'card', missed: true });
  });

  it('still lights the tab itself, which is the tab bar', () => {
    store.setTabBarHeight(83);
    showMe(4, '/');
    const spotlight = mountSpotlight();
    mountTarget('tab.exams', { x: 200, y: 770, width: 78, height: 52 });
    spotlight.rerender();
    expect(spotlight.bubbleHint()).toBe('Tap Exams');
  });

  it('lights the points pill in the header, which the bar never covers', () => {
    store.setTabBarHeight(83);
    showMe(11, '/');
    const spotlight = mountSpotlight();
    mountTarget('header.points', { x: 250, y: 40, width: 70, height: 32 });
    spotlight.rerender();
    expect(spotlight.bubbleHint()).toBe('Tap your points');
  });
});

describe('nit 6 (code review), loose end (b): wrappers render only when what they show changes', () => {
  // FINDING (QA 12 Dec, minor): every TourTargetView reads the whole tour state (and the pathname), so each tour move
  // re-renders all wrappers on screen, the five tab bar ones included, even when none of them is wanted. On iOS
  // that is a commit over the tab items while their indicator fades (withTiming 180 ms), the suspected cause of
  // rules left lit on visited tabs. Expected: a wrapper that is not wanted before or after a move does not render.
  it('a tab wrapper does not render again while the tour moves through cards that do not point at it', () => {
    store.dispatchTour({ type: 'startManual', step: 0 });
    const tab = mountTarget('tab.exams', { x: 312, y: 780, width: 78, height: 52 });
    const before = tab.hook.renderCount;
    store.dispatchTour({ type: 'next' });
    store.dispatchTour({ type: 'list' });
    store.dispatchTour({ type: 'list' });
    store.dispatchTour({ type: 'minimize' });
    store.dispatchTour({ type: 'expand' });
    expect(tab.hook.renderCount).toBe(before);
  });
});
