import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TargetId } from '../steps';

/**
 * Nit 11 of docs/specs/reviewer-guide-and-tour.md: the wrapper re-measuring and the spotlight's find time, in the hook
 * harness under fake timers. The wrapper's native view is a fake whose `measureInWindow` answers from where the
 * control is drawn, at once or later. The scroll the screen gives the tour is a fake too.
 */

const nav = vi.hoisted(() => ({ pathname: '/', scroller: null as null | { scrollToOffset: (offset: number) => void; getContentView: () => unknown } }));

vi.mock('react', async (importOriginal) => {
  const { harnessHooks } = await import('@/testing/hookHarness');
  return {
    ...(await importOriginal<typeof import('react')>()),
    ...harnessHooks,
    useContext: () => nav.scroller,
    // Each hook subscribes once; a change that leaves the snapshot equal renders nothing, as in React.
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
const { resetFakeFileSystem } = await import('../../backup/__tests__/fakeFileSystem');
const store = await import('../store');
const { TourTargetView, REMEASURE_MS } = await import('../TourTargetView');
const { TourSpotlight, FIND_TIMEOUT_MS } = await import('../components/TourSpotlight');

type Place = { x: number; y: number; width: number; height: number };
type Measured = (x: number, y: number, width: number, height: number) => void;

function mountTarget(id: TargetId, place: Place, options: { isAnswerLate?: boolean; hitSlop?: number; isFocused?: boolean; layoutTop?: number } = {}) {
  const drawn = { ...place };
  const late: Measured[] = [];
  const measureCalls = { count: 0 };
  const fakeView = {
    measureInWindow: (answer: Measured) => {
      measureCalls.count += 1;
      if (options.isAnswerLate) late.push(answer);
      else answer(drawn.x, drawn.y, drawn.width, drawn.height);
    },
    measureLayout: (_content: unknown, answer: (left: number, top: number) => void) => answer(0, options.layoutTop ?? 0),
  };
  const hook = renderHook(() => TourTargetView({ id, isFocused: options.isFocused ?? true, hitSlop: options.hitSlop, children: null }));
  const view = () => hook.result as unknown as { props: { ref: { current: unknown }; style?: unknown; pointerEvents?: string; onLayout: (event: unknown) => void } };
  // The native view is attached after the first render, as React attaches a ref; then it lays out.
  view().props.ref.current = fakeView;
  const layOut = () => view().props.onLayout({ nativeEvent: { layout: { x: 0, y: drawn.y, width: drawn.width, height: drawn.height } } });
  layOut();
  return {
    hook,
    view,
    measureCalls,
    layOut,
    move: (next: Partial<Place>) => Object.assign(drawn, next),
    answerLate: () => late.splice(0).forEach((answer) => answer(drawn.x, drawn.y, drawn.width, drawn.height)),
  };
}

function rectOf(id: TargetId) {
  const probe = renderHook(() => store.useTargetRect(id));
  return () => {
    probe.rerender();
    return probe.result;
  };
}

function showMe(stepIndex: number, pathname: string) {
  nav.pathname = pathname;
  store.dispatchTour({ type: 'startManual', step: stepIndex });
  store.dispatchTour({ type: 'showMe' });
}

const ON_SCREEN: Place = { x: 20, y: 500, width: 350, height: 60 };
const IDS: TargetId[] = ['points.send', 'points.buy', 'topics.new', 'exams.new', 'tab.exams', 'nav.back'];

beforeEach(async () => {
  vi.useFakeTimers();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  resetFakeFileSystem();
  await store.forgetTourOnPhone();
  for (const id of IDS) store.setTargetRect(id, null);
  store.setTabBarHeight(0);
  nav.pathname = '/';
  nav.scroller = null;
});
afterEach(() => {
  cleanupHooks();
  vi.useRealTimers();
});

describe('the wrapper re-measures while it is wanted (W2)', () => {
  it('measures at once and again every 250 ms, and stops when Show me moves on', () => {
    showMe(11, '/points');
    const send = mountTarget('points.send', ON_SCREEN);
    expect(send.measureCalls.count).toBe(1);
    vi.advanceTimersByTime(REMEASURE_MS * 4);
    expect(send.measureCalls.count).toBe(5);
    store.dispatchTour({ type: 'targetPressed' });
    vi.advanceTimersByTime(REMEASURE_MS * 4);
    expect(send.measureCalls.count).toBe(5);
  });

  it('does nothing at all while Show me is not running', () => {
    store.dispatchTour({ type: 'startManual', step: 11 });
    nav.pathname = '/points';
    const send = mountTarget('points.send', ON_SCREEN);
    send.layOut();
    vi.advanceTimersByTime(REMEASURE_MS * 8);
    expect(send.measureCalls.count).toBe(0);
    expect(rectOf('points.send')()).toBeNull();
  });

  it('does nothing for a target on a screen that is not in front', () => {
    showMe(11, '/points');
    const send = mountTarget('points.send', ON_SCREEN, { isFocused: false });
    vi.advanceTimersByTime(REMEASURE_MS * 4);
    expect(send.measureCalls.count).toBe(0);
  });

  it('follows a control that was slow to settle: its first answer is where it started, a later one where it stopped', () => {
    showMe(11, '/points');
    const send = mountTarget('points.send', { ...ON_SCREEN, x: 390 });
    expect(rectOf('points.send')()?.x).toBe(390);
    send.move({ x: 20 });
    vi.advanceTimersByTime(REMEASURE_MS);
    expect(rectOf('points.send')()?.x).toBe(20);
  });

  it('clears its rect when it is no longer wanted, and measures the control, not its slop, when it has one', () => {
    showMe(1, '/topics');
    const pill = mountTarget('topics.new', { x: 10, y: 60, width: 74, height: 50 }, { hitSlop: 6 });
    expect(rectOf('topics.new')()).toEqual({ x: 16, y: 66, width: 62, height: 38 });
    store.dispatchTour({ type: 'targetPressed' });
    pill.hook.rerender();
    expect(rectOf('topics.new')()).toBeNull();
  });
});

describe('F1: a late answer after the wrapper stopped wanting the target', () => {
  it('writes no rect when the wrapper unmounts first', () => {
    showMe(11, '/points');
    const send = mountTarget('points.send', ON_SCREEN, { isAnswerLate: true });
    vi.advanceTimersByTime(REMEASURE_MS * 2);
    send.hook.unmount();
    send.answerLate();
    expect(rectOf('points.send')()).toBeNull();
  });

  it('writes no rect from an ask made before Show me moved off it and back on', () => {
    showMe(11, '/points');
    const send = mountTarget('points.send', ON_SCREEN, { isAnswerLate: true });
    store.dispatchTour({ type: 'expand' });
    send.hook.rerender();
    store.dispatchTour({ type: 'showMe' });
    send.hook.rerender();
    send.answerLate();
    // The asks made in the new wanting are answered; the ones from before the break are not. One rect, from the new asks.
    expect(rectOf('points.send')()).toEqual(ON_SCREEN);
  });
});

describe('the wrapper brings a target into view (W3)', () => {
  const scroller = { scrollToOffset: vi.fn(), getContentView: vi.fn(() => ({}) as unknown) };
  beforeEach(() => {
    store.setBottomInset(0);
    scroller.scrollToOffset.mockClear();
    scroller.getContentView.mockImplementation(() => ({}));
    nav.scroller = scroller;
  });

  it('scrolls to the target (a little below the top) when it sits below the window', () => {
    showMe(11, '/points');
    mountTarget('points.send', { x: 20, y: 900, width: 350, height: 60 }, { layoutTop: 700 });
    expect(scroller.scrollToOffset).toHaveBeenCalledWith(676);
  });

  it('scrolls when the target sits under the tab bar on a tab, though it is inside the window', () => {
    store.setTabBarHeight(83);
    showMe(4, '/exams');
    mountTarget('exams.new', { x: 20, y: 790, width: 350, height: 40 }, { layoutTop: 500 });
    expect(scroller.scrollToOffset).toHaveBeenCalledWith(476);
  });

  it('does not scroll for a bar on Points, which is a pushed screen with no tab bar', () => {
    store.setTabBarHeight(83);
    showMe(11, '/points');
    mountTarget('points.send', { x: 20, y: 790, width: 350, height: 40 }, { layoutTop: 500 });
    expect(scroller.scrollToOffset).not.toHaveBeenCalled();
  });

  it('does not scroll a target that is on screen, and a tab is never scrolled for the bar it is in', () => {
    store.setTabBarHeight(83);
    showMe(4, '/');
    mountTarget('tab.exams', { x: 312, y: 770, width: 78, height: 52 });
    expect(scroller.scrollToOffset).not.toHaveBeenCalled();
  });

  it('scrolls a target whose ring would touch the bottom edge, though its centre is on screen (step 10)', () => {
    store.setBottomInset(24);
    showMe(9, '/settings');
    mountTarget('settings.backup', { x: 20, y: 770, width: 350, height: 56 }, { layoutTop: 1200 });
    expect(scroller.scrollToOffset).toHaveBeenCalledWith(1176);
  });

  it('leaves a target whose ring sits inside the safe area where it is', () => {
    store.setBottomInset(24);
    showMe(9, '/settings');
    mountTarget('settings.backup', { x: 20, y: 600, width: 350, height: 56 }, { layoutTop: 1000 });
    expect(scroller.scrollToOffset).not.toHaveBeenCalled();
  });

  it('goes back to the top when the list cannot say where a row is', () => {
    scroller.getContentView.mockImplementation(() => null);
    showMe(2, '/topics');
    mountTarget('topics.firstRow', { x: 20, y: -80, width: 350, height: 60 });
    expect(scroller.scrollToOffset).toHaveBeenCalledWith(0);
  });
});

describe('F4: a wrapper renders when its own answer changes', () => {
  it('a wrapper that Show me does not want does not render as Show me opens and closes', () => {
    store.dispatchTour({ type: 'startManual', step: 11 });
    nav.pathname = '/points';
    const unrelated = mountTarget('topics.new', ON_SCREEN);
    const before = unrelated.hook.renderCount;
    store.dispatchTour({ type: 'showMe' });
    store.dispatchTour({ type: 'targetPressed' });
    store.dispatchTour({ type: 'expand' });
    expect(unrelated.hook.renderCount).toBe(before);
  });
});

describe('the find time (W2)', () => {
  it('counts from the screen laying out: the wait starts again when the screen in front reports it', () => {
    showMe(11, '/points');
    mountSpotlightOnly();
    vi.advanceTimersByTime(FIND_TIMEOUT_MS - 500);
    // The Points screen has just laid out, with its rows not yet there: the wait starts again.
    mountTarget('points.buy', ON_SCREEN).layOut();
    vi.advanceTimersByTime(FIND_TIMEOUT_MS - 100);
    expect(store.getTour().mode).toBe('spotlight');
    vi.advanceTimersByTime(100);
    expect(store.getTour()).toMatchObject({ mode: 'card', missed: true });
  });

  it('does not count a stall: a phone too busy to tick for a second is not a control that is missing', () => {
    showMe(11, '/points');
    mountSpotlightOnly();
    vi.advanceTimersByTime(FIND_TIMEOUT_MS - 750);
    // The JS thread is blocked for 3 s; the clock moves and every held-up timer fires in one go.
    vi.setSystemTime(Date.now() + 3000);
    vi.advanceTimersByTime(REMEASURE_MS);
    expect(store.getTour().mode).toBe('spotlight');
  });

  it('still gives the card back after the full time when nothing ever reports', () => {
    showMe(11, '/points');
    mountSpotlightOnly();
    vi.advanceTimersByTime(FIND_TIMEOUT_MS);
    expect(store.getTour()).toMatchObject({ mode: 'card', missed: true });
  });
});

function mountSpotlightOnly() {
  return renderHook(() => TourSpotlight());
}
