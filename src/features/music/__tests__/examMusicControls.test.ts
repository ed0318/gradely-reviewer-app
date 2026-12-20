import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExamMusicControls } from '../hooks/useExamMusic';

/**
 * Music on the exam screen as drawn (D-B2, D-B5; UI spec sections 4 and 5): the header button and its dot, the
 * mini-player Sheet in each of its states, and how TakeExamSession feeds useExamMusic (the Quit dialog, Submit and a
 * screen pushed on top all hold the music). Copy is still being edited, so the tests read props, roles and icons.
 */

const { stand } = vi.hoisted(() => ({ stand: (name: string) => Object.assign(() => null, { displayName: name }) }));

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
vi.mock('@gorhom/bottom-sheet', () => ({ BottomSheetScrollView: stand('BottomSheetScrollView') }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/theme/seasons', () => ({ ACTIVE_THEME: 'classic' }));
vi.mock('@/components/Button', () => import('@/testing/componentStubs'));
vi.mock('@/components/Card', () => import('@/testing/componentStubs'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/components/Note', () => import('@/testing/componentStubs'));
vi.mock('@/components/Row', () => import('@/testing/componentStubs'));
vi.mock('@/components/Sheet', () => import('@/testing/componentStubs'));
vi.mock('@/components/ProgressBar', () => import('@/testing/componentStubs'));
vi.mock('@/components/PrimaryPill', () => ({ PrimaryPill: stand('PrimaryPill') }));
vi.mock('@/components/season/SeasonHeaderBlock', () => ({ SeasonHeaderBlock: stand('SeasonHeaderBlock') }));
vi.mock('@/components/ConfirmDeleteModal', () => ({ ConfirmDeleteModal: stand('ConfirmDeleteModal') }));
vi.mock('@/features/exams/components/ExamFlagButton', () => ({ ExamFlagButton: stand('ExamFlagButton') }));
vi.mock('@/features/exams/components/ExamTimerChip', () => ({ ExamTimerChip: stand('ExamTimerChip') }));
vi.mock('@/features/exams/components/QuestionView', () => ({ QuestionView: stand('QuestionView') }));
vi.mock('@/features/exams/components/TakeFooter', () => ({ TakeFooter: stand('TakeFooter') }));
vi.mock('@/features/exams/components/QuestionMapSheet', () => ({ QuestionMapSheet: stand('QuestionMapSheet') }));

const held = vi.hoisted(() => ({
  sheetVisible: [] as boolean[],
  session: null as unknown as Record<string, unknown>,
  musicArgs: [] as Array<[boolean, boolean]>,
  music: null as unknown as ExamMusicControls,
}));
vi.mock('@/components/useControlledSheet', () => ({
  useControlledSheet: (visible: boolean) => {
    held.sheetVisible.push(visible);
    return { sheetRef: { current: null }, onOpenChange: () => undefined };
  },
}));
vi.mock('@/features/exams/hooks/useTakeSession', () => ({ useTakeSession: () => held.session }));
vi.mock('@/features/exams/hooks/useQuestionMap', () => ({ useQuestionMap: () => ({ isOpen: false, isFlaggedOnly: false, openAll: vi.fn(), openFlagged: vi.fn(), close: vi.fn() }) }));
vi.mock('../hooks/useExamMusic', () => ({
  useExamMusic: (isScreenActive: boolean, isClockRunning: boolean) => {
    held.musicArgs.push([isScreenActive, isClockRunning]);
    return held.music;
  },
}));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, callComponent, collectElements, nameOf } = await import('@/testing/elementTree');
const { MusicPlayerSheet } = await import('../components/MusicPlayerSheet');
const { MusicHeaderButton } = await import('../components/MusicHeaderButton');
const { TakeHeader } = await import('@/features/exams/components/TakeHeader');
const { TakeExamSession } = await import('@/features/exams/components/TakeExamSession');
const { describeExamMusicState, describeHeaderMusic } = await import('../musicWording');

type Props = Record<string, unknown>;
const builtin = { id: 'builtin-1', title: 'Nocturne', kind: 'builtin' as const, source: 1 };

const controls = (overrides: Partial<ExamMusicControls> = {}): ExamMusicControls => ({
  currentTrack: builtin,
  isPlaying: true,
  isPausedByPerson: false,
  failedTrackIds: [],
  isNothingPlayable: false,
  isLoading: false,
  position: 1,
  trackCount: 3,
  isSkippingLinks: false,
  isEnabled: true,
  isTurnedOffForThisExam: false,
  isShuffleOn: false,
  repeat: 'all',
  togglePlay: vi.fn(),
  next: vi.fn(),
  previous: vi.fn(),
  toggleShuffle: vi.fn(),
  setRepeat: vi.fn(),
  turnOffForThisExam: vi.fn(),
  turnOnForThisExam: vi.fn(),
  ...overrides,
});

const sheet = (music: ExamMusicControls, onClose = vi.fn()) => renderHook(() => MusicPlayerSheet({ visible: true, music, onClose })).result;
const pills = (tree: unknown) => allNamed(tree, 'PrimaryPill').map((element) => element.props as Props);
const skipPills = (tree: unknown) => pills(tree).filter((props) => props.icon === 'skipPrevious' || props.icon === 'skipNext');
const playButton = (tree: unknown, music: ExamMusicControls) => allNamed(tree, 'Button').find((element) => element.props.onPress === music.togglePlay)?.props as Props | undefined;
const leadingIcon = (props: Props | undefined) => (props?.leading as { props: { name: string } } | undefined)?.props.name;

beforeEach(() => {
  vi.clearAllMocks();
  held.sheetVisible.length = 0;
  held.musicArgs.length = 0;
});
afterEach(() => cleanupHooks());

describe('the mini-player Sheet while music plays', () => {
  it('has Previous, Pause and Next, each acting on the player', () => {
    const music = controls();
    const tree = sheet(music);
    const [previous, next] = skipPills(tree);
    expect(previous).toMatchObject({ icon: 'skipPrevious', onPress: music.previous });
    expect(next).toMatchObject({ icon: 'skipNext', onPress: music.next });
    expect(leadingIcon(playButton(tree, music))).toBe('pause');
    (playButton(tree, music)?.onPress as () => void)();
    expect(music.togglePlay).toHaveBeenCalledTimes(1);
  });

  it('names the icon-only Previous and Next for screen readers, and reads track changes politely', () => {
    const tree = sheet(controls());
    for (const pill of skipPills(tree)) expect(String(pill.accessibilityLabel ?? '')).not.toBe('');
    expect(collectElements(tree).some((element) => element.props.accessibilityLiveRegion === 'polite')).toBe(true);
    expect(collectElements(tree).some((element) => element.props.accessibilityRole === 'header')).toBe(true);
  });

  it('offers Play after the person paused it', () => {
    const music = controls({ isPlaying: false, isPausedByPerson: true });
    expect(leadingIcon(playButton(sheet(music), music))).toBe('playArrow');
  });

  it('offers Pause while the first track loads, and says it is loading instead of the place in the list', () => {
    const loading = controls({ isPlaying: false, isLoading: true });
    const playingRow = allNamed(sheet(controls()), 'Row')[0].props.subtitle;
    const tree = sheet(loading);
    expect(leadingIcon(playButton(tree, loading))).toBe('pause');
    expect(allNamed(tree, 'Row')[0].props.subtitle).not.toBe(playingRow);
  });

  it('shows the track title in the now-playing row', () => {
    expect(allNamed(sheet(controls()), 'Row')[0].props.title).toBe('Nocturne');
  });

  it('cycles Repeat all, one, off, all from its pill', () => {
    for (const [from, to] of [['all', 'one'], ['one', 'off'], ['off', 'all']] as const) {
      const music = controls({ repeat: from });
      const repeat = pills(sheet(music)).find((props) => props.icon === 'repeat' || props.icon === 'repeatOnce');
      (repeat?.onPress as () => void)();
      expect(music.setRepeat).toHaveBeenCalledWith(to);
    }
  });

  it('shows Shuffle and Repeat state in the fill as well as the words', () => {
    const on = pills(sheet(controls({ isShuffleOn: true, repeat: 'one' })));
    const off = pills(sheet(controls({ isShuffleOn: false, repeat: 'off' })));
    expect(on.find((props) => props.icon === 'shuffle')?.tone).toBe('navy');
    expect(on.find((props) => props.icon === 'repeatOnce')?.tone).toBe('navy');
    expect(off.find((props) => props.icon === 'shuffle')?.tone).toBe('sheet');
    expect(off.find((props) => props.icon === 'repeat')?.tone).toBe('sheet');
    expect(on.find((props) => props.icon === 'shuffle')?.label).not.toBe(off.find((props) => props.icon === 'shuffle')?.label);
  });

  it('toggles Shuffle and turns music off for this exam', () => {
    const music = controls();
    const tree = sheet(music);
    (pills(tree).find((props) => props.icon === 'shuffle')?.onPress as () => void)();
    expect(music.toggleShuffle).toHaveBeenCalledTimes(1);
    const quiet = allNamed(tree, 'Button').find((element) => element.props.variant === 'quiet');
    (quiet?.props.onPress as () => void)();
    expect(music.turnOffForThisExam).toHaveBeenCalledTimes(1);
  });

  it('has no close button; a screen reader escape gesture closes it', () => {
    const onClose = vi.fn();
    const tree = sheet(controls(), onClose);
    expect(collectElements(tree).find((element) => element.props.onPress === onClose)).toBeUndefined();
    expect(allNamed(tree, 'BottomSheetScrollView')[0].props.onAccessibilityEscape).toBe(onClose);
  });

  it('follows the visible flag', () => {
    renderHook(() => MusicPlayerSheet({ visible: false, music: controls(), onClose: vi.fn() }));
    expect(held.sheetVisible.at(-1)).toBe(false);
  });
});

describe('the Sheet with fewer tracks', () => {
  it('leaves Previous and Next out with one track', () => {
    expect(skipPills(sheet(controls({ trackCount: 1 })))).toHaveLength(0);
  });

  it('leaves Previous and Next out when only one track has not failed', () => {
    expect(skipPills(sheet(controls({ trackCount: 3, failedTrackIds: ['a', 'b'] })))).toHaveLength(0);
  });

  // UI spec: "With 1 playable track, Previous and Next are left out." Two tracks, one a link while offline, is one
  // playable track; pressing Next then restarts the same song.
  it('leaves Previous and Next out when the only other track is a link and the phone is offline', () => {
    expect(skipPills(sheet(controls({ trackCount: 2, isSkippingLinks: true })))).toHaveLength(0);
  });

  it('explains a skipped link or a failed track in a warning note, and stays quiet otherwise', () => {
    const notes = (music: ExamMusicControls) => allNamed(sheet(music), 'Note').map((element) => element.props.tone);
    expect(notes(controls())).toEqual([]);
    expect(notes(controls({ isSkippingLinks: true }))).toEqual(['warn']);
    expect(notes(controls({ failedTrackIds: ['x'] }))).toEqual(['warn']);
  });
});

describe('the Sheet when there is no music', () => {
  it('turned off for this exam: a note and one button to turn it back on, no transport', () => {
    const music = controls({ isTurnedOffForThisExam: true, currentTrack: null, isPlaying: false, isNothingPlayable: true });
    const tree = sheet(music);
    expect(pills(tree)).toHaveLength(0);
    const buttons = allNamed(tree, 'Button').map((element) => element.props as Props);
    expect(buttons).toHaveLength(1);
    expect(buttons[0].variant).toBeUndefined();
    (buttons[0].onPress as () => void)();
    expect(music.turnOnForThisExam).toHaveBeenCalledTimes(1);
    expect(allNamed(tree, 'Note').map((element) => element.props.tone)).toEqual(['neutral']);
  });

  it('nothing playable: a neutral note and only the quiet turn-off, never blocking the exam', () => {
    const music = controls({ isNothingPlayable: true, currentTrack: null, isPlaying: false });
    const tree = sheet(music);
    expect(pills(tree)).toHaveLength(0);
    expect(playButton(tree, music)).toBeUndefined();
    const buttons = allNamed(tree, 'Button').map((element) => element.props as Props);
    expect(buttons.map((props) => props.variant)).toEqual(['quiet']);
    (buttons[0].onPress as () => void)();
    expect(music.turnOffForThisExam).toHaveBeenCalledTimes(1);
  });
});

describe('the header music button', () => {
  const states = ['playing', 'paused', 'loading', 'off', 'nothing'] as const;

  it('says each of its five states in words, and draws the dot only while playing', () => {
    const labels = new Set<string>();
    for (const state of states) {
      const tree = callComponent(MusicHeaderButton, { state, onPress: vi.fn() });
      const button = collectElements(tree)[0];
      expect(button.props.accessibilityRole).toBe('button');
      expect(button.props.accessibilityLabel).toBe(describeHeaderMusic(state));
      expect(button.props.style).toMatchObject({ width: 44, height: 44 });
      labels.add(String(button.props.accessibilityLabel));
      expect(allNamed(tree, 'View')).toHaveLength(state === 'playing' ? 2 : 1);
    }
    expect(labels.size).toBe(5);
  });

  it('is in one state at a time, turned off first, then nothing playable, then playing, then loading', () => {
    const base = { isTurnedOffForThisExam: false, isNothingPlayable: false, isPlaying: false, isLoading: false };
    expect(describeExamMusicState({ ...base, isTurnedOffForThisExam: true, isNothingPlayable: true })).toBe('off');
    expect(describeExamMusicState({ ...base, isNothingPlayable: true, isPlaying: true })).toBe('nothing');
    expect(describeExamMusicState({ ...base, isPlaying: true, isLoading: true })).toBe('playing');
    expect(describeExamMusicState({ ...base, isLoading: true })).toBe('loading');
    expect(describeExamMusicState(base)).toBe('paused');
  });
});

describe('TakeHeader', () => {
  const header = (music?: { state: 'playing'; onOpen: () => void }) =>
    callComponent(TakeHeader, {
      position: 3,
      total: 10,
      isFlagged: false,
      line: 'Biology',
      clock: { current: { seconds: 0 } },
      isClockRunning: true,
      onQuit: vi.fn(),
      onOpenQuestionMap: vi.fn(),
      onToggleFlag: vi.fn(),
      onPause: vi.fn(),
      music,
    });
  const quitStyle = (tree: unknown) => (collectElements(tree).find((element) => element.props.accessibilityLabel === 'Quit the exam')?.props.style as unknown[]).filter(Boolean);

  it('is as before with music off: no music button, Quit at its own width', () => {
    const tree = header();
    expect(allNamed(tree, 'MusicHeaderButton')).toHaveLength(0);
    expect(quitStyle(tree)).toHaveLength(1);
  });

  it('shows the music button left of Flag while music is on, and widens Quit so the count stays centred', () => {
    const onOpen = vi.fn();
    const tree = header({ state: 'playing', onOpen });
    const button = allNamed(tree, 'MusicHeaderButton')[0].props as Props;
    expect(button).toMatchObject({ state: 'playing', onPress: onOpen });
    expect(quitStyle(tree)).toContainEqual({ minWidth: 88 });
    const musicAt = collectElements(tree).findIndex((element) => element.props.state === 'playing');
    const flagAt = collectElements(tree).findIndex((element) => nameOf(element) === 'ExamFlagButton');
    expect(musicAt).toBeGreaterThan(-1);
    expect(flagAt).toBeGreaterThan(musicAt);
  });
});

describe('TakeExamSession feeds the music', () => {
  const question = { id: 'q1' };
  const sessionOf = (overrides: Record<string, unknown> = {}) => ({
    counts: { unanswered: 0, flagged: 0 },
    isQuitOpen: false,
    isFinishing: false,
    isFinishOpen: false,
    index: 0,
    isLast: false,
    answer: null,
    given: {},
    question,
    clockRef: { current: { seconds: 0 } },
    persistProgress: vi.fn(),
    setIsQuitOpen: vi.fn(),
    setIsFinishOpen: vi.fn(),
    toggleFlag: vi.fn(),
    choose: vi.fn(),
    type: vi.fn(),
    previous: vi.fn(),
    next: vi.fn(),
    goTo: vi.fn(),
    leave: vi.fn(),
    finish: vi.fn(),
    ...overrides,
  });
  const data = { status: 'ready', attempt: { attemptNumber: 1, sourceAttemptId: null, onlyMissed: false }, exam: { name: 'Biology' }, questions: [question] } as never;
  const mount = (session: Record<string, unknown>, music = controls()) => {
    held.session = session;
    held.music = music;
    return renderHook(() => TakeExamSession({ data }));
  };

  it('lets music play while the exam is in front and nothing holds the clock', () => {
    mount(sessionOf());
    expect(held.musicArgs.at(-1)).toEqual([true, true]);
  });

  it('holds the music while the Quit dialog is open', () => {
    mount(sessionOf({ isQuitOpen: true }));
    expect(held.musicArgs.at(-1)).toEqual([true, false]);
  });

  it('ends the sitting for the music once Submit has begun (fade and stop)', () => {
    mount(sessionOf({ isFinishing: true }));
    expect(held.musicArgs.at(-1)).toEqual([false, false]);
  });

  it('holds the music while another screen is on top of the exam', () => {
    const screen = mount(sessionOf());
    screen.blur();
    expect(held.musicArgs.at(-1)).toEqual([true, false]);
    screen.focus();
    expect(held.musicArgs.at(-1)).toEqual([true, true]);
  });

  it('gives the header no music button while music is off', () => {
    const tree = mount(sessionOf(), controls({ isEnabled: false })).result;
    expect(allNamed(tree, 'TakeHeader')[0].props.music).toBeUndefined();
  });

  it("gives the header the music's state, and its button opens and closes the Sheet", () => {
    const screen = mount(sessionOf(), controls({ isPlaying: false, isPausedByPerson: true }));
    const music = allNamed(screen.result, 'TakeHeader')[0].props.music as { state: string; onOpen: () => void };
    expect(music.state).toBe('paused');
    expect(allNamed(screen.result, 'MusicPlayerSheet')[0].props.visible).toBe(false);
    music.onOpen();
    expect(allNamed(screen.result, 'MusicPlayerSheet')[0].props.visible).toBe(true);
    (allNamed(screen.result, 'MusicPlayerSheet')[0].props.onClose as () => void)();
    expect(allNamed(screen.result, 'MusicPlayerSheet')[0].props.visible).toBe(false);
  });
});
