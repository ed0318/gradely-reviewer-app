import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MusicPrefs, MusicTrack } from '@/features/preferences/preferenceTypes';

/**
 * Settings › Music as drawn (UI spec section 3): the loading and ready states, the list of the person's tracks, the
 * Add buttons and their caps, the notes, the track rows (switch and Remove as two siblings for screen readers), the
 * built-in rows and the Settings group that opens the screen. Copy is still being edited, so the tests read props,
 * roles and states rather than words.
 */

const { stand } = vi.hoisted(() => ({ stand: (name: string) => Object.assign(() => null, { displayName: name }) }));

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', async () => ({ ...(await import('@/testing/reactNativeStub')), Switch: stand('Switch') }));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
vi.mock('@shopify/flash-list', () => ({ FlashList: stand('FlashList') }));
vi.mock('@/components/Card', () => import('@/testing/componentStubs'));
vi.mock('@/components/Divider', () => import('@/testing/componentStubs'));
vi.mock('@/components/EmptyState', () => import('@/testing/componentStubs'));
vi.mock('@/components/PushedScreenHeader', () => import('@/testing/componentStubs'));
vi.mock('@/components/Screen', () => import('@/testing/componentStubs'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/components/Note', () => import('@/testing/componentStubs'));
vi.mock('@/components/Eyebrow', () => import('@/testing/componentStubs'));
vi.mock('@/components/Row', () => import('@/testing/componentStubs'));
vi.mock('@/components/Segmented', () => import('@/testing/componentStubs'));
vi.mock('@/components/Button', () => import('@/testing/componentStubs'));
vi.mock('@/components/Bone', () => ({ Bone: stand('Bone') }));
vi.mock('@/features/account/components/settings/SettingsRows', () => ({ SettingsRows: stand('SettingsRows') }));
vi.mock('@/features/account/components/settings/SettingsSection', () => import('@/testing/componentStubs'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('../components/AddMusicLinkDialog', () => ({ AddMusicLinkDialog: stand('AddMusicLinkDialog') }));
vi.mock('../components/BuiltInCreditsSheet', () => ({ BuiltInCreditsSheet: stand('BuiltInCreditsSheet') }));
vi.mock('../builtinTracks', () => ({
  BUILTIN_TRACKS: [
    { id: 'builtin-1', title: 'Nocturne', performer: 'P', source: 'S', license: 'CC0', asset: 1, durationMs: 240_100 },
    { id: 'builtin-2', title: 'Adagio', performer: 'P', source: 'S', license: 'CC0', asset: 2, durationMs: 163_600 },
  ],
}));

const held = vi.hoisted(() => ({ screen: null as unknown as Record<string, unknown>, status: 'ready' as 'ready' | 'loading', music: null as unknown as MusicPrefs }));
vi.mock('../hooks/useMusicScreen', () => ({ useMusicScreen: () => held.screen }));
vi.mock('@/features/preferences/hooks/usePreferences', () => ({ usePreferences: () => ({ status: held.status, preferences: { music: held.music } }) }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, callComponent, collectElements, nameOf } = await import('@/testing/elementTree');
const { Platform, setFontScale } = await import('@/testing/reactNativeStub');
const { router } = await import('@/testing/expoRouterStub');
const { DEFAULT_MUSIC_PREFS } = await import('../musicPrefsParsing');
const { default: MusicSettingsScreen } = await import('../../../../app/settings/music');
const { MusicTrackRow } = await import('../components/MusicTrackRow');
const { MusicTrackSwitch } = await import('../components/MusicTrackSwitch');
const { MusicAddBar } = await import('../components/MusicAddBar');
const { MusicListIntro } = await import('../components/MusicListIntro');
const { MusicListOutro } = await import('../components/MusicListOutro');
const { MusicPlaybackCard } = await import('../components/MusicPlaybackCard');
const { MusicStatusNote } = await import('../components/MusicStatusNote');
const { MusicSettingsSection } = await import('../components/MusicSettingsSection');
const { AccessibilityInfo } = await import('@/testing/reactNativeStub');

type Props = Record<string, unknown>;
const song = (id: string, isOn = true): MusicTrack => ({ id, kind: 'file', title: `Song ${id}`, source: `music/${id}.mp3`, isOn, addedAt: 0 });
const link = (id: string): MusicTrack => ({ id, kind: 'link', title: `Link ${id}`, source: `https://example.com/${id}.mp3`, isOn: true, addedAt: 0 });

const screenOf = (overrides: Record<string, unknown> = {}) => {
  const screen = screenBase(overrides);
  // What is drawn is the first page of the list; a test that sets no page draws every track.
  return { visibleTracks: (screen.music as MusicPrefs).tracks, trackPager: { isShown: false, rangeText: '1–2 of 2', spokenRangeText: 'Tracks 1 to 2 of 2', hasPrevious: false, hasNext: false, goPrevious: vi.fn(), goNext: vi.fn() }, ...screen };
};
const screenBase = (overrides: Record<string, unknown> = {}) => ({
  isReady: true,
  music: { ...DEFAULT_MUSIC_PREFS, tracks: [song('a'), link('b')] },
  failedIds: new Set<string>(),
  previewId: null as string | null,
  previewPhase: 'idle' as 'idle' | 'loading' | 'playing',
  togglePreview: vi.fn(),
  isOffline: false,
  fileSizeTexts: { a: '4.2 MB' } as Record<string, string>,
  isAdding: false,
  isLinkOpen: false,
  message: null,
  fileCount: 1,
  playableCount: 4,
  hasLink: true,
  isSongsFull: false,
  isLinksFull: false,
  isIos: false,
  isNothingOn: false,
  confirmModal: null,
  clearMessage: vi.fn(),
  openLink: vi.fn(),
  closeLink: vi.fn(),
  addSongs: vi.fn(async () => undefined),
  addLink: vi.fn(),
  requestRemove: vi.fn(),
  setMusicOn: vi.fn(),
  setShuffle: vi.fn(),
  setRepeat: vi.fn(),
  setTrackOn: vi.fn(),
  setBuiltinOn: vi.fn(),
  ...overrides,
});

beforeEach(() => {
  vi.clearAllMocks();
  held.screen = screenOf();
  held.status = 'ready';
  held.music = DEFAULT_MUSIC_PREFS;
  setFontScale(1);
  Platform.OS = 'android';
});
afterEach(() => {
  cleanupHooks();
  setFontScale(1);
  Platform.OS = 'android';
});

describe('the Music screen', () => {
  it('shows bones and no list while the preferences are read, and the Add buttons are not there to press', () => {
    held.screen = screenOf({ isReady: false });
    const tree = renderHook(() => MusicSettingsScreen()).result;
    expect(allNamed(tree, 'MusicLoadingBones')).toHaveLength(1);
    expect(allNamed(tree, 'FlashList')).toHaveLength(0);
  });

  it("lists the person's tracks by id, with the intro above, an empty state for none, and the built-ins below", () => {
    const tree = renderHook(() => MusicSettingsScreen()).result;
    const list = allNamed(tree, 'FlashList')[0].props as Props;
    expect((list.data as MusicTrack[]).map((track) => track.id)).toEqual(['a', 'b']);
    expect((list.keyExtractor as (track: MusicTrack) => string)(song('x'))).toBe('x');
    expect(collectElements(list.ListHeaderComponent).map(nameOf)).toContain('MusicListIntro');
    expect(collectElements(list.ListEmptyComponent).map(nameOf)).toContain('EmptyState');
    expect(collectElements(list.ListFooterComponent).map(nameOf)).toContain('MusicListOutro');
  });

  it('gives the previewing track\'s row the phase and every row the one Play handler', () => {
    const togglePreview = vi.fn();
    held.screen = screenOf({ previewId: 'b', previewPhase: 'playing', togglePreview });
    const tree = renderHook(() => MusicSettingsScreen()).result;
    const list = allNamed(tree, 'FlashList')[0].props as Props;
    const render = list.renderItem as (info: { item: MusicTrack; index: number }) => unknown;
    const first = allNamed(render({ item: song('a'), index: 0 }), 'MusicTrackRow')[0].props as Props;
    const second = allNamed(render({ item: link('b'), index: 1 }), 'MusicTrackRow')[0].props as Props;
    expect([first.previewPhase, second.previewPhase]).toEqual(['idle', 'playing']);
    expect(first.onPreview).toBe(togglePreview);
    expect(list.extraData).toMatchObject({ previewId: 'b', previewPhase: 'playing' });
    const outro = allNamed(list.ListFooterComponent, 'MusicListOutro')[0].props as Props;
    expect(outro).toMatchObject({ previewId: 'b', previewPhase: 'playing', onPreview: togglePreview });
  });

  it('draws each row with its switch and Remove wired to that track, and marks a failed one in words', () => {
    const screen = screenOf({ failedIds: new Set(['a']) });
    held.screen = screen;
    const tree = renderHook(() => MusicSettingsScreen()).result;
    const list = allNamed(tree, 'FlashList')[0].props as Props;
    const render = list.renderItem as (info: { item: MusicTrack; index: number }) => unknown;
    const failedRow = allNamed(render({ item: song('a'), index: 0 }), 'MusicTrackRow')[0].props as Props;
    expect(failedRow).toMatchObject({ title: 'Song a', isProblem: true, isOn: true });
    expect(failedRow).not.toHaveProperty('icon');
    expect(failedRow.trackId).toBe('a');
    (failedRow.onToggle as (trackId: string, isOn: boolean) => void)('a', false);
    expect(screen.setTrackOn).toHaveBeenCalledWith('a', false);
    (failedRow.onRemove as (trackId: string) => void)('a');
    expect(screen.requestRemove).toHaveBeenCalledWith('a');
    // The same two functions go to every row, so a memoised row is not redrawn for another row's change.
    const otherRow = allNamed(render({ item: song('c'), index: 2 }), 'MusicTrackRow')[0].props as Props;
    expect(otherRow.onToggle).toBe(failedRow.onToggle);
    expect(otherRow.onRemove).toBe(failedRow.onRemove);
    const linkRow = allNamed(render({ item: link('b'), index: 1 }), 'MusicTrackRow')[0].props as Props;
    expect(linkRow).toMatchObject({ isProblem: false });
  });

  it("shows each track's length in its line when it is known, and nothing for one that is not", () => {
    held.screen = screenOf({ fileSizeTexts: { a: '482 KB' } });
    const tree = renderHook(() => MusicSettingsScreen()).result;
    const render = (allNamed(tree, 'FlashList')[0].props as Props).renderItem as (info: { item: MusicTrack; index: number }) => unknown;
    const subtitleOf = (item: MusicTrack) => (allNamed(render({ item, index: 0 }), 'MusicTrackRow')[0].props as Props).subtitle;
    expect(subtitleOf({ ...song('a'), durationMs: 192_000 })).toBe('On this phone · 3:12 · 482 KB');
    expect(subtitleOf({ ...link('b'), durationMs: 372_000 })).toBe('Link · 6:12');
    expect(subtitleOf(link('b'))).toBe('Link');
  });

  it("draws the built-in rows with their lengths", () => {
    const outro = renderHook(() => MusicListOutro({ disabledIds: [], failedIds: new Set(), onToggle: vi.fn(), previewId: null, previewPhase: 'idle', onPreview: vi.fn() })).result;
    expect(allNamed(outro, 'MusicTrackRow').map((row) => (row.props as Props).subtitle)).toEqual(['Built-in piano · 4:00', 'Built-in piano · 2:44']);
  });

  describe('paging "Your tracks"', () => {
    const closesCard = (element: unknown) => JSON.stringify((allNamed(element, 'View')[0].props as Props).style).includes('borderBottomWidth');
    const renderAt = (index: number) => {
      const tree = renderHook(() => MusicSettingsScreen()).result;
      const list = allNamed(tree, 'FlashList')[0].props as Props;
      return { list, row: (list.renderItem as (info: { item: MusicTrack; index: number }) => unknown)({ item: song('x'), index }) };
    };

    it('draws only the visible tracks, with no Prev / Next row and the last track closing the card, when there is one page', () => {
      const { list, row } = renderAt(1);
      expect((list.data as MusicTrack[]).map((track) => track.id)).toEqual(['a', 'b']);
      expect(allNamed(list.ListFooterComponent, 'MusicTrackPager')).toHaveLength(0);
      expect(closesCard(row)).toBe(true);
    });

    it('puts the Prev / Next row after the last visible track, which then leaves the card open', () => {
      const trackPager = { isShown: true, rangeText: '1–5 of 13', spokenRangeText: 'Tracks 1 to 5 of 13', hasPrevious: false, hasNext: true, goPrevious: vi.fn(), goNext: vi.fn() };
      held.screen = screenOf({ visibleTracks: [song('a'), song('b')], trackPager, music: { ...DEFAULT_MUSIC_PREFS, tracks: Array.from({ length: 13 }, (_, index) => song(`s${index}`)) } });
      const { list, row } = renderAt(1);
      expect(closesCard(row)).toBe(false);
      expect(closesCard(renderAt(0).row)).toBe(false);
      const pager = allNamed(list.ListFooterComponent, 'MusicTrackPager')[0].props as Props;
      expect(pager).toMatchObject({ rangeText: '1–5 of 13', spokenRangeText: 'Tracks 1 to 5 of 13', hasPrevious: false, hasNext: true, onPrevious: trackPager.goPrevious, onNext: trackPager.goNext });
    });
  });

  it('gives a link a different line while offline', () => {
    const online = allNamed(((allNamed(renderHook(() => MusicSettingsScreen()).result, 'FlashList')[0].props as Props).renderItem as (info: { item: MusicTrack; index: number }) => unknown)({ item: link('b'), index: 0 }), 'MusicTrackRow')[0].props.subtitle;
    held.screen = screenOf({ isOffline: true });
    const offline = allNamed(((allNamed(renderHook(() => MusicSettingsScreen()).result, 'FlashList')[0].props as Props).renderItem as (info: { item: MusicTrack; index: number }) => unknown)({ item: link('b'), index: 0 }), 'MusicTrackRow')[0].props.subtitle;
    expect(offline).not.toBe(online);
  });

  it('opens the Add link dialog from the screen state and hands it addLink and closeLink', () => {
    const screen = screenOf({ isLinkOpen: true });
    held.screen = screen;
    const dialog = allNamed(renderHook(() => MusicSettingsScreen()).result, 'AddMusicLinkDialog')[0].props as Props;
    expect(dialog).toMatchObject({ visible: true, onAdd: screen.addLink, onCancel: screen.closeLink });
  });
});

describe('the Add buttons', () => {
  const buttons = (props: Partial<Parameters<typeof MusicAddBar>[0]> = {}) => {
    const handlers = { onAddSongs: vi.fn(), onAddLink: vi.fn() };
    const tree = renderHook(() => MusicAddBar({ isAdding: false, isSongsFull: false, isLinksFull: false, ...handlers, ...props })).result;
    const [songs, links] = allNamed(tree, 'Button').map((element) => element.props as Props);
    return { tree, songs, links, handlers };
  };

  it('are both usable, side by side, with Add from phone the primary one', () => {
    const { songs, links, handlers } = buttons();
    expect(songs).toMatchObject({ isDisabled: false, isBusy: false });
    expect(songs.variant).toBeUndefined();
    expect(links).toMatchObject({ isDisabled: false, variant: 'outline' });
    (songs.onPress as () => void)();
    (links.onPress as () => void)();
    expect(handlers.onAddSongs).toHaveBeenCalledTimes(1);
    expect(handlers.onAddLink).toHaveBeenCalledTimes(1);
  });

  it('are both off while songs are copied, the songs one showing busy', () => {
    const { songs, links } = buttons({ isAdding: true });
    expect(songs).toMatchObject({ isBusy: true, isDisabled: true });
    expect(links.isDisabled).toBe(true);
  });

  it('turn off one at a time as each cap is reached', () => {
    expect(buttons({ isSongsFull: true })).toMatchObject({ songs: { isDisabled: true }, links: { isDisabled: false } });
    expect(buttons({ isLinksFull: true })).toMatchObject({ links: { isDisabled: true } });
  });

  it('stack one per line at large text', () => {
    const row = (tree: unknown) => (allNamed(tree, 'View')[0].props.style as unknown[]).filter(Boolean);
    expect(row(buttons().tree)).toHaveLength(1);
    setFontScale(2);
    expect(row(buttons().tree)).toHaveLength(2);
  });
});

describe('the intro above the list', () => {
  const intro = (overrides: Record<string, unknown> = {}) => callComponent(MusicListIntro, { screen: screenOf(overrides) as never, trackCount: 2 });
  const notes = (tree: unknown) => allNamed(tree, 'Note').map((element) => element.props as Props);

  it('wires the playback card to the saved values and setters', () => {
    const screen = screenOf({ music: { ...DEFAULT_MUSIC_PREFS, isOn: true, isShuffleOn: true, repeat: 'one' } });
    const card = allNamed(callComponent(MusicListIntro, { screen: screen as never, trackCount: 0 }), 'MusicPlaybackCard')[0].props as Props;
    expect(card).toMatchObject({ isOn: true, isShuffleOn: true, repeat: 'one', onToggleOn: screen.setMusicOn, onToggleShuffle: screen.setShuffle, onChangeRepeat: screen.setRepeat });
  });

  it('always shows the help note, with more to say on iPhone (Files app only)', () => {
    const android = notes(intro({ isIos: false }));
    const ios = notes(intro({ isIos: true }));
    expect(android).toHaveLength(1);
    expect(ios).toHaveLength(1);
    expect(String(ios[0].text).length).toBeGreaterThan(String(android[0].text).length);
  });

  it('warns when music is on and nothing is turned on', () => {
    expect(notes(intro({ isNothingOn: true })).map((note) => note.tone)).toEqual(['neutral', 'warn']);
  });

  it('shows the offline note only when offline with a link in the list', () => {
    expect(notes(intro({ isOffline: true, hasLink: true })).map((note) => note.icon)).toEqual(['info', 'wifi']);
    expect(notes(intro({ isOffline: true, hasLink: false }))).toHaveLength(1);
    expect(notes(intro({ isOffline: false, hasLink: true }))).toHaveLength(1);
  });

  it('hands the status slot the last message and its OK', () => {
    const screen = screenOf({ message: { tone: 'warn', lines: ['x'] } });
    const slot = allNamed(callComponent(MusicListIntro, { screen: screen as never, trackCount: 0 }), 'MusicStatusNote')[0].props as Props;
    expect(slot).toMatchObject({ message: { tone: 'warn', lines: ['x'] }, onClear: screen.clearMessage });
  });
});

describe('the status slot', () => {
  it('is an always-mounted polite live region, empty with no message', () => {
    const tree = renderHook(() => MusicStatusNote({ message: null, onClear: vi.fn() })).result;
    expect(allNamed(tree, 'View')[0].props.accessibilityLiveRegion).toBe('polite');
    expect(allNamed(tree, 'Note')).toHaveLength(0);
  });

  it('shows one note per message with an OK that clears it, and announces it on iPhone', () => {
    Platform.OS = 'ios';
    const onClear = vi.fn();
    const tree = renderHook(() => MusicStatusNote({ message: { tone: 'warn', lines: ['one', 'two'] }, onClear })).result;
    const note = allNamed(tree, 'Note')[0].props as { tone: string; actions: Array<{ onPress: () => void }> };
    expect(note.tone).toBe('warn');
    note.actions[0].onPress();
    expect(onClear).toHaveBeenCalledTimes(1);
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledTimes(1);
  });
});

describe('the playback card', () => {
  const card = () => {
    const handlers = { onToggleOn: vi.fn(), onToggleShuffle: vi.fn(), onChangeRepeat: vi.fn() };
    const tree = callComponent(MusicPlaybackCard, { isOn: false, isShuffleOn: false, repeat: 'all', ...handlers });
    return { tree, handlers };
  };

  it('has the Music and Shuffle switches, showing the values given, saving through their setters', () => {
    const { tree, handlers } = card();
    const rows = (allNamed(tree, 'SettingsRows')[0].props as { rows: Array<{ icon: string; switch: { isOn: boolean; onToggle: (isOn: boolean) => void } }> }).rows;
    expect(rows.map((row) => [row.icon, row.switch.isOn])).toEqual([['musicNote', false], ['shuffle', false]]);
    rows[0].switch.onToggle(true);
    rows[1].switch.onToggle(true);
    expect(handlers.onToggleOn).toHaveBeenCalledWith(true);
    expect(handlers.onToggleShuffle).toHaveBeenCalledWith(true);
  });

  it('offers Repeat off, all and one as radios, on All by default, wrapping at large text', () => {
    const { tree, handlers } = card();
    const segmented = allNamed(tree, 'Segmented')[0].props as { options: Array<{ key: string }>; value: string; wrapAtLargeText: boolean; onChange: (key: string) => void };
    expect(segmented.options.map((option) => option.key)).toEqual(['off', 'all', 'one']);
    expect(segmented).toMatchObject({ value: 'all', wrapAtLargeText: true });
    segmented.onChange('one');
    expect(handlers.onChangeRepeat).toHaveBeenCalledWith('one');
  });
});

describe('a track row', () => {
  const row = (props: Partial<Parameters<typeof MusicTrackRow>[0]> = {}) => {
    const handlers = { onToggle: vi.fn(), onRemove: vi.fn(), onPreview: vi.fn() };
    const tree = callComponent(MusicTrackRow, { trackId: 't1', title: 'Study mix', subtitle: 'On this phone', isProblem: false, isOn: true, previewPhase: 'idle', ...handlers, ...props });
    return { tree, handlers };
  };

  it('is a switch for screen readers, named with its title and line, its small drawn switch showing the state', () => {
    const { tree, handlers } = row();
    const toggle = collectElements(tree).find((element) => element.props.accessibilityRole === 'switch');
    expect(toggle?.props).toMatchObject({ accessibilityState: { checked: true } });
    expect(String(toggle?.props.accessibilityLabel)).toContain('Study mix');
    expect(String(toggle?.props.accessibilityLabel)).toContain('On this phone');
    (toggle?.props.onPress as () => void)();
    expect(handlers.onToggle).toHaveBeenCalledWith('t1', false);
    expect(allNamed(tree, 'MusicTrackSwitch')[0].props).toMatchObject({ isOn: true });
    expect(allNamed(row({ isOn: false }).tree, 'MusicTrackSwitch')[0].props).toMatchObject({ isOn: false });
  });

  it('draws its small switch hidden from screen readers, filled with a white knob when on and outlined with a grey knob when off', () => {
    const on = callComponent(MusicTrackSwitch, { isOn: true }) as { props: Record<string, unknown> };
    const off = callComponent(MusicTrackSwitch, { isOn: false }) as { props: Record<string, unknown> };
    expect(on.props).toMatchObject({ accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' });
    expect(on.props.style).toMatchObject([{ width: 32, height: 18 }, { alignItems: 'flex-end' }]);
    expect(off.props.style).toMatchObject([{ width: 32, height: 18 }, { alignItems: 'flex-start' }]);
  });

  it('has a separate Remove button named for the track, with a 44 pt touch', () => {
    const { tree, handlers } = row();
    const buttons = collectElements(tree).filter((element) => element.props.accessibilityRole === 'button');
    const remove = buttons.find((button) => String(button.props.accessibilityLabel).startsWith('Remove'));
    expect(buttons).toHaveLength(2);
    expect(String(remove?.props.accessibilityLabel)).toContain('Study mix');
    // A 44 pt box of its own, with no hitSlop that could reach into the Play button beside it; the 28 pt circle is drawn inside.
    expect(remove?.props.hitSlop).toBeUndefined();
    expect(remove?.props.style).toMatchObject({ width: 44, height: 44 });
    expect(allNamed(remove, 'View')[0].props.style).toMatchObject({ width: 28, height: 28 });
    (remove?.props.onPress as () => void)();
    expect(handlers.onRemove).toHaveBeenCalledWith('t1');
    expect(handlers.onToggle).not.toHaveBeenCalled();
    expect(handlers.onPreview).not.toHaveBeenCalled();
  });

  it('has no Remove for a built-in track, but still its Play button', () => {
    const { tree } = row({ onRemove: undefined });
    const buttons = collectElements(tree).filter((element) => element.props.accessibilityRole === 'button');
    expect(buttons.map((button) => button.props.accessibilityLabel)).toEqual(['Play Study mix']);
  });

  const previewButton = (props: Partial<Parameters<typeof MusicTrackRow>[0]> = {}) => {
    const { tree, handlers } = row(props);
    const button = collectElements(tree).find((element) => String(element.props.accessibilityLabel).match(/^(Play|Stop) /));
    return { tree, handlers, button };
  };

  it('has a small 28 pt Play circle in its own 44 pt touch, beside the switch, named for the track, that previews it even when its switch is off', () => {
    const { handlers, button } = previewButton({ isOn: false });
    expect(button?.props).toMatchObject({ accessibilityLabel: 'Play Study mix', accessibilityRole: 'button', accessibilityState: { selected: false, busy: false } });
    expect(button?.props.hitSlop).toBeUndefined();
    expect(button?.props.style).toMatchObject({ width: 44, height: 44 });
    expect(allNamed(button, 'View')[0].props.style).toMatchObject([{ width: 28, height: 28 }, false]);
    (button?.props.onPress as () => void)();
    expect(handlers.onPreview).toHaveBeenCalledWith('t1');
    expect(handlers.onToggle).not.toHaveBeenCalled();
  });

  it('turns into Stop while it loads and plays, announcing the state, with the icon changing as well as the colour', () => {
    const idle = previewButton();
    expect(allNamed(idle.tree, 'Icon').map((icon) => icon.props.name)).toContain('playArrow');
    const loading = previewButton({ previewPhase: 'loading' });
    expect(loading.button?.props).toMatchObject({ accessibilityLabel: 'Stop Study mix', accessibilityState: { selected: true, busy: true } });
    expect(allNamed(loading.tree, 'ActivityIndicator')).toHaveLength(1);
    const playing = previewButton({ previewPhase: 'playing' });
    expect(playing.button?.props).toMatchObject({ accessibilityLabel: 'Stop Study mix', accessibilityState: { selected: true, busy: false } });
    expect(allNamed(playing.tree, 'Icon').map((icon) => icon.props.name)).toContain('pause');
  });
});

describe('the built-in tracks under the list', () => {
  it('lists each with a switch and no Remove, off when turned off, and saves by id', () => {
    const onToggle = vi.fn();
    const tree = renderHook(() => MusicListOutro({ disabledIds: ['builtin-2'], failedIds: new Set(['builtin-1']), onToggle, previewId: 'builtin-2', previewPhase: 'playing', onPreview: vi.fn() })).result;
    const rows = allNamed(tree, 'MusicTrackRow').map((element) => element.props as Props);
    expect(rows.map((props) => [props.title, props.isOn, props.isProblem, props.onRemove])).toEqual([
      ['Nocturne', true, true, undefined],
      ['Adagio', false, false, undefined],
    ]);
    (rows[1].onToggle as (trackId: string, isOn: boolean) => void)('builtin-2', true);
    expect(onToggle).toHaveBeenCalledWith('builtin-2', true);
    expect(rows.map((props) => props.previewPhase)).toEqual(['idle', 'playing']);
  });

  it('opens the credits sheet from About the built-in tracks', () => {
    const hook = renderHook(() => MusicListOutro({ disabledIds: [], failedIds: new Set(), onToggle: vi.fn(), previewId: null, previewPhase: 'idle', onPreview: vi.fn() }));
    expect(allNamed(hook.result, 'BuiltInCreditsSheet')[0].props.visible).toBe(false);
    (allNamed(hook.result, 'Row')[0].props.onPress as () => void)();
    expect(allNamed(hook.result, 'BuiltInCreditsSheet')[0].props.visible).toBe(true);
    (allNamed(hook.result, 'BuiltInCreditsSheet')[0].props.onClose as () => void)();
    expect(allNamed(hook.result, 'BuiltInCreditsSheet')[0].props.visible).toBe(false);
  });
});

describe('the Music group in Settings', () => {
  it('is not drawn until the preferences are read', () => {
    held.status = 'loading';
    expect(renderHook(() => MusicSettingsSection()).result).toBeNull();
  });

  it('says On for a new phone, Off when the person turned it off, the On summary changes with the playable count, and the row opens Settings › Music', () => {
    const summary = () => (allNamed(renderHook(() => MusicSettingsSection()).result, 'SettingsSection')[0].props as { summary: string }).summary;
    expect(DEFAULT_MUSIC_PREFS.isOn).toBe(true);
    held.music = { ...DEFAULT_MUSIC_PREFS, isOn: false };
    const off = summary();
    held.music = { ...DEFAULT_MUSIC_PREFS, isOn: true };
    const onAllBuiltins = summary();
    held.music = { ...DEFAULT_MUSIC_PREFS, isOn: true, tracks: [song('a')] };
    const onWithSong = summary();
    expect(new Set([off, onAllBuiltins, onWithSong]).size).toBe(3);
    const row = (allNamed(renderHook(() => MusicSettingsSection()).result, 'SettingsSection')[0].props as { rows: Array<{ onPress: () => void }> }).rows[0];
    row.onPress();
    expect(router.push).toHaveBeenCalledWith('/settings/music');
  });
});
