import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MusicPrefs, MusicTrack, Preferences } from '@/features/preferences/preferenceTypes';

/**
 * Settings › Music (T-B4, UI spec section 3): Add from phone with its caps and notes, Add link with its refusals,
 * Remove behind a confirmation, the switches, and what the screen says when a save fails. The real music actions
 * run against a preferences file held in memory; only the picker, the file moves and the confirm modal are stand-ins.
 * Copy is still being edited, so the tests read tones, line counts and state, not the words.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('../measureAudioDuration', () => ({ measureAudioDurationMs: async () => null }));

const held = vi.hoisted(() => ({
  status: 'ready' as 'ready' | 'loading',
  file: null as unknown as Preferences,
  isWriteFailing: false,
  isOffline: false,
  sizes: {} as Record<string, number | null>,
  sizeTexts: {} as Record<string, string | undefined>,
  sizeReads: 0,
  pick: null as unknown as () => Promise<Array<{ uri: string; name: string }> | null>,
  confirm: null as unknown as ReturnType<typeof import('vitest').vi.fn>,
  deleted: [] as string[],
  discarded: [] as string[],
  idCount: 0,
  previewId: null as string | null,
  toggleTrackPreview: null as unknown as ReturnType<typeof import('vitest').vi.fn>,
  stopPreview: null as unknown as ReturnType<typeof import('vitest').vi.fn>,
  order: [] as string[],
}));

vi.mock('@/features/preferences/hooks/usePreferences', () => ({ usePreferences: () => ({ status: held.status, preferences: held.file }) }));
vi.mock('@/features/preferences/preferenceFiles', () => ({
  readPreferences: async () => held.file,
  updatePreferences: async (update: (current: Preferences) => Preferences) => {
    if (held.isWriteFailing) throw new Error('disk full');
    held.file = update(held.file);
    return held.file;
  },
}));
vi.mock('@/features/preferences/preferenceQueries', () => ({ applySavedPreferences: () => undefined }));
vi.mock('@/state/useIsServerUnreachable', () => ({ useIsServerUnreachable: () => held.isOffline }));
vi.mock('@/components/ConfirmDeleteModal', () => ({ useConfirmDelete: () => ({ confirmDelete: held.confirm, confirmModal: null }) }));
vi.mock('../builtinTracks', () => ({ BUILTIN_TRACKS: [{ id: 'builtin-1', title: 'Piano', performer: 'P', source: 'S', license: 'CC0', asset: 7 }] }));
vi.mock('../hooks/useTrackPreview', () => ({ useTrackPreview: () => ({ previewId: held.previewId, previewPhase: held.previewId ? 'playing' : 'idle', togglePreview: held.toggleTrackPreview, stopPreview: held.stopPreview }) }));
vi.mock('../pickMusicFiles', () => ({ pickMusicFiles: () => held.pick() }));
vi.mock('../musicFiles', () => ({
  resolveMusicFileUri: (source: string) => `file:///docs/${source}`,
  readMusicFileSizeText: (source: string) => {
    held.sizeReads += 1;
    return source in held.sizeTexts ? held.sizeTexts[source] : '4.2 MB';
  },
  readCachedFileSize: (uri: string) => (uri in held.sizes ? held.sizes[uri] : 1024),
  storeMusicFile: (_uri: string, id: string, extension: string) => `music/${id}.${extension}`,
  deleteMusicFile: (source: string) => void (held.deleted.push(source), held.order.push('delete')),
  discardCachedFile: (uri: string) => void held.discarded.push(uri),
}));
vi.mock('@/lib/ids', () => ({ createId: () => `id${(held.idCount += 1)}` }));
vi.mock('@/lib/serverClock', () => ({ serverNow: () => 1_000 }));

const { renderHook, cleanupHooks, settle, deferred } = await import('@/testing/hookHarness');
const { DEFAULT_PREFERENCES } = await import('@/features/preferences/preferenceParsing');
const { MAX_MUSIC_FILE_BYTES, MAX_MUSIC_FILES, MAX_MUSIC_TRACKS } = await import('../musicLimits');
const { clearMusicFailures, getFailedMusicTrackIds, rememberMusicFailure } = await import('../musicFailureMemory');
const { useMusicScreen } = await import('../hooks/useMusicScreen');

const song = (id: string, isOn = true): MusicTrack => ({ id, kind: 'file', title: `Song ${id}`, source: `music/${id}.mp3`, isOn, addedAt: 0 });
const link = (id: string, isOn = true): MusicTrack => ({ id, kind: 'link', title: `Link ${id}`, source: `https://example.com/${id}.mp3`, isOn, addedAt: 0 });
const songs = (count: number) => Array.from({ length: count }, (_, index) => song(`s${index}`));
const links = (count: number) => Array.from({ length: count }, (_, index) => link(`l${index}`));
const picked = (name: string) => ({ uri: `file:///cache/${name}`, name });

const withMusic = (music: Partial<MusicPrefs>) => {
  held.file = { ...DEFAULT_PREFERENCES, music: { ...DEFAULT_PREFERENCES.music, ...music } };
};
const open = () => renderHook(() => useMusicScreen());

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  held.status = 'ready';
  withMusic({});
  held.isWriteFailing = false;
  held.isOffline = false;
  held.sizes = {};
  held.sizeTexts = {};
  held.sizeReads = 0;
  held.pick = async () => null;
  held.confirm = vi.fn();
  held.deleted = [];
  held.discarded = [];
  held.idCount = 0;
  held.previewId = null;
  held.toggleTrackPreview = vi.fn();
  held.order = [];
  held.stopPreview = vi.fn(() => void held.order.push('stop'));
  clearMusicFailures();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  cleanupHooks();
  warn.mockRestore();
});

describe('Add from phone', () => {
  it('is busy while the songs are copied, then frees both buttons and confirms in a neutral note', async () => {
    const picker = deferred<Array<{ uri: string; name: string }> | null>();
    held.pick = () => picker.promise;
    const screen = open();
    void screen.result.addSongs();
    expect(screen.result.isAdding).toBe(true);
    picker.resolve([picked('a.mp3'), picked('b.m4a')]);
    await settle();
    expect(screen.result.isAdding).toBe(false);
    expect(screen.result.message).toMatchObject({ tone: 'neutral' });
    expect(screen.result.message?.lines).toHaveLength(1);
    expect(held.file.music.tracks.map((track) => track.source)).toEqual(['music/id1.mp3', 'music/id2.m4a']);
  });

  it('says nothing and adds nothing when the picker is closed', async () => {
    const screen = open();
    await screen.result.addSongs();
    expect(screen.result.message).toBeNull();
    expect(screen.result.isAdding).toBe(false);
    expect(held.file.music.tracks).toEqual([]);
  });

  it('keeps the songs that fit and lists each refused one, with the added count, in one warning note', async () => {
    withMusic({ tracks: songs(MAX_MUSIC_FILES - 2) });
    held.sizes = { 'file:///cache/huge.mp3': MAX_MUSIC_FILE_BYTES + 1, 'file:///cache/exact.mp3': MAX_MUSIC_FILE_BYTES };
    held.pick = async () => [picked('huge.mp3'), picked('exact.mp3'), picked('ok.mp3'), picked('thirty-first.mp3')];
    const screen = open();
    await screen.result.addSongs();
    expect(screen.result.message?.tone).toBe('warn');
    // Two refusals (over 25 MB, the 31st song), then the "2 added" line.
    expect(screen.result.message?.lines).toHaveLength(3);
    expect(held.file.music.tracks.filter((track) => track.kind === 'file')).toHaveLength(MAX_MUSIC_FILES);
    expect(held.discarded).toEqual(['file:///cache/huge.mp3', 'file:///cache/thirty-first.mp3']);
  });

  it('shows at most three refusals and then one "and N more" line', async () => {
    withMusic({ tracks: songs(MAX_MUSIC_FILES) });
    held.pick = async () => ['a', 'b', 'c', 'd', 'e'].map((name) => picked(`${name}.mp3`));
    const screen = open();
    await screen.result.addSongs();
    expect(screen.result.message).toMatchObject({ tone: 'warn' });
    expect(screen.result.message?.lines).toHaveLength(4);
  });

  it('warns, and is no longer busy, when the picker cannot open', async () => {
    held.pick = async () => {
      throw new Error('no native module');
    };
    const screen = open();
    await screen.result.addSongs();
    expect(screen.result.message?.tone).toBe('warn');
    expect(screen.result.isAdding).toBe(false);
  });

  it('turns Add from phone off at 30 songs, and both Add buttons off at 100 tracks', () => {
    withMusic({ tracks: songs(MAX_MUSIC_FILES - 1) });
    expect(open().result).toMatchObject({ isSongsFull: false, isLinksFull: false, fileCount: MAX_MUSIC_FILES - 1 });
    withMusic({ tracks: songs(MAX_MUSIC_FILES) });
    expect(open().result).toMatchObject({ isSongsFull: true, isLinksFull: false });
    withMusic({ tracks: [...songs(10), ...links(MAX_MUSIC_TRACKS - 10)] });
    expect(open().result).toMatchObject({ isSongsFull: true, isLinksFull: true });
  });

  // Project rule: never set state after unmount. Leaving Settings › Music while a big song is still being copied is easy:
  // the picker has closed and the person presses Back.
  it('sets no state when the screen closes while songs are still being copied', async () => {
    const picker = deferred<Array<{ uri: string; name: string }> | null>();
    held.pick = () => picker.promise;
    const screen = open();
    void screen.result.addSongs();
    screen.unmount();
    picker.resolve([picked('a.mp3')]);
    await settle();
    expect(held.file.music.tracks).toHaveLength(1);
    expect(screen.setsAfterUnmount).toBe(0);
  });
});

describe('paging the tracks', () => {
  const ids = (screen: ReturnType<typeof open>) => screen.result.visibleTracks.map((track) => track.id);
  const removeTrack = async (screen: ReturnType<typeof open>, trackId: string) => {
    screen.result.requestRemove(trackId);
    (held.confirm.mock.calls.at(-1)?.[0] as { onConfirm: () => void }).onConfirm();
    await settle();
    screen.rerender();
  };

  it('shows the first five, with the full totals and the range, and Prev off', () => {
    withMusic({ tracks: songs(13) });
    const screen = open();
    expect(ids(screen)).toEqual(['s0', 's1', 's2', 's3', 's4']);
    expect(screen.result.trackPager).toMatchObject({ isShown: true, rangeText: '1–5 of 13', spokenRangeText: 'Tracks 1 to 5 of 13', hasPrevious: false, hasNext: true });
    expect(screen.result.music.tracks).toHaveLength(13);
    expect(screen.result.fileCount).toBe(13);
  });

  it('steps through the middle page to the last, a part page, and back', () => {
    withMusic({ tracks: songs(13) });
    const screen = open();
    screen.result.trackPager.goNext();
    expect(ids(screen)).toEqual(['s5', 's6', 's7', 's8', 's9']);
    expect(screen.result.trackPager).toMatchObject({ rangeText: '6–10 of 13', hasPrevious: true, hasNext: true });
    screen.result.trackPager.goNext();
    expect(ids(screen)).toEqual(['s10', 's11', 's12']);
    expect(screen.result.trackPager).toMatchObject({ rangeText: '11–13 of 13', spokenRangeText: 'Tracks 11 to 13 of 13', hasPrevious: true, hasNext: false });
    screen.result.trackPager.goPrevious();
    expect(screen.result.trackPager.rangeText).toBe('6–10 of 13');
  });

  it('does not go past either end', () => {
    withMusic({ tracks: songs(8) });
    const screen = open();
    screen.result.trackPager.goPrevious();
    expect(ids(screen)[0]).toBe('s0');
    screen.result.trackPager.goNext();
    screen.result.trackPager.goNext();
    expect(ids(screen)).toEqual(['s5', 's6', 's7']);
    expect(screen.result.trackPager.hasNext).toBe(false);
  });

  it('shows no Prev / Next row for five tracks or fewer', () => {
    for (const count of [0, 1, 5]) {
      withMusic({ tracks: songs(count) });
      const screen = open();
      expect(screen.result.trackPager.isShown).toBe(false);
      expect(screen.result.visibleTracks).toHaveLength(count);
    }
  });

  it('jumps to the last page, where it is, when a song is added', async () => {
    withMusic({ tracks: songs(13) });
    held.pick = async () => [picked('new.mp3')];
    const screen = open();
    await screen.result.addSongs();
    screen.rerender();
    expect(ids(screen)).toHaveLength(4);
    expect(screen.result.visibleTracks.at(-1)?.source).toBe('music/id1.mp3');
    expect(screen.result.trackPager).toMatchObject({ rangeText: '11–14 of 14', hasNext: false });
  });

  it('keeps the page when a track is removed', async () => {
    withMusic({ tracks: songs(13) });
    const screen = open();
    screen.result.trackPager.goNext();
    await removeTrack(screen, 's5');
    expect(ids(screen)).toEqual(['s6', 's7', 's8', 's9', 's10']);
    expect(screen.result.trackPager.rangeText).toBe('6–10 of 12');
  });

  it('steps back a page when the last track of the last page is removed', async () => {
    withMusic({ tracks: songs(11) });
    const screen = open();
    screen.result.trackPager.goNext();
    screen.result.trackPager.goNext();
    expect(ids(screen)).toEqual(['s10']);
    await removeTrack(screen, 's10');
    expect(ids(screen)).toEqual(['s5', 's6', 's7', 's8', 's9']);
    expect(screen.result.trackPager).toMatchObject({ rangeText: '6–10 of 10', hasNext: false });
  });

  it('drops the Prev / Next row when removing leaves five tracks, and starts at page 1 on a new visit', async () => {
    withMusic({ tracks: songs(6) });
    const screen = open();
    screen.result.trackPager.goNext();
    await removeTrack(screen, 's5');
    expect(screen.result.trackPager.isShown).toBe(false);
    expect(ids(screen)).toEqual(['s0', 's1', 's2', 's3', 's4']);
    withMusic({ tracks: songs(13) });
    expect(ids(open())[0]).toBe('s0');
  });
});

describe('Add link', () => {
  it.each([
    ['https://www.youtube.com/watch?v=abc', 'streaming_service'],
    ['https://open.spotify.com/track/abc', 'streaming_service'],
    ['http://example.com/song.mp3', 'not_https'],
    ['example.com/song.mp3', 'invalid'],
    ['   ', 'invalid'],
  ])('refuses %s as %s, keeps the dialog open and saves nothing', async (typed, reason) => {
    const screen = open();
    screen.result.openLink();
    const refusal = await screen.result.addLink(typed);
    expect(refusal).toMatchObject({ ok: false, reason });
    expect(screen.result.isLinkOpen).toBe(true);
    expect(screen.result.message).toBeNull();
    expect(held.file.music.tracks).toEqual([]);
  });

  it('adds a direct audio link, closes the dialog and confirms in a neutral note, even offline', async () => {
    held.isOffline = true;
    const screen = open();
    screen.result.openLink();
    expect(await screen.result.addLink('  https://cdn.example.com/Study%20Mix.mp3  ')).toBeNull();
    expect(screen.result.isLinkOpen).toBe(false);
    expect(screen.result.message?.tone).toBe('neutral');
    expect(held.file.music.tracks).toEqual([expect.objectContaining({ kind: 'link', source: 'https://cdn.example.com/Study%20Mix.mp3', title: 'Study Mix', isOn: true })]);
  });

  it('refuses the same link twice and the 101st track', async () => {
    withMusic({ tracks: [link('a')] });
    const screen = open();
    expect(await screen.result.addLink('https://example.com/a.mp3')).toMatchObject({ reason: 'duplicate' });
    withMusic({ tracks: [...songs(MAX_MUSIC_FILES), ...links(MAX_MUSIC_TRACKS - MAX_MUSIC_FILES)] });
    expect(await screen.result.addLink('https://example.com/new.mp3')).toMatchObject({ reason: 'list_full' });
    expect(held.file.music.tracks).toHaveLength(MAX_MUSIC_TRACKS);
  });
});

describe('the file sizes', () => {
  it("reads each song's size once for the list, leaves a link and an unreadable song out, and reads again only when the list changes", () => {
    withMusic({ tracks: [song('a'), song('b'), link('c')] });
    held.sizeTexts = { 'music/b.mp3': undefined };
    const screen = open();
    expect(screen.result.fileSizeTexts).toEqual({ a: '4.2 MB' });
    expect(held.sizeReads).toBe(2);
    screen.rerender();
    screen.rerender();
    expect(held.sizeReads).toBe(2);
    withMusic({ tracks: [song('a')] });
    screen.rerender();
    expect(held.sizeReads).toBe(3);
  });
});

describe('Remove', () => {
  it('does nothing for a track that is no longer on the list', () => {
    withMusic({ tracks: [song('a')] });
    open().result.requestRemove('gone');
    expect(held.confirm).not.toHaveBeenCalled();
  });

  it('asks first, in the danger tone with no word to type, and removes nothing until confirmed', () => {
    withMusic({ tracks: [song('a')] });
    const screen = open();
    screen.result.requestRemove('a');
    expect(held.confirm).toHaveBeenCalledTimes(1);
    expect(held.confirm.mock.calls[0][0]).toMatchObject({ tone: 'danger', confirmWord: null });
    expect(held.file.music.tracks).toHaveLength(1);
    expect(held.deleted).toEqual([]);
  });

  it("deletes the app's copy of a song, clears its Can't play mark and confirms", async () => {
    withMusic({ tracks: [song('a'), song('b')] });
    rememberMusicFailure('a');
    const screen = open();
    screen.result.requestRemove('a');
    (held.confirm.mock.calls[0][0] as { onConfirm: () => void }).onConfirm();
    await settle();
    expect(held.file.music.tracks.map((track) => track.id)).toEqual(['b']);
    expect(held.deleted).toEqual(['music/a.mp3']);
    expect(getFailedMusicTrackIds().has('a')).toBe(false);
    expect(screen.result.message?.tone).toBe('neutral');
  });

  it('stops the preview of the track being removed before its file is deleted', async () => {
    withMusic({ tracks: [song('a'), song('b')] });
    held.previewId = 'a';
    const screen = open();
    screen.result.requestRemove('a');
    (held.confirm.mock.calls[0][0] as { onConfirm: () => void }).onConfirm();
    await settle();
    expect(held.stopPreview).toHaveBeenCalledOnce();
    expect(held.order).toEqual(['stop', 'delete']);
  });

  it('leaves another track\'s preview playing when a different track is removed', async () => {
    withMusic({ tracks: [song('a'), song('b')] });
    held.previewId = 'b';
    const screen = open();
    screen.result.requestRemove('a');
    (held.confirm.mock.calls[0][0] as { onConfirm: () => void }).onConfirm();
    await settle();
    expect(held.stopPreview).not.toHaveBeenCalled();
  });

  it('only takes a link off the list, never deleting a file', async () => {
    withMusic({ tracks: [link('a')] });
    const screen = open();
    screen.result.requestRemove('a');
    (held.confirm.mock.calls[0][0] as { onConfirm: () => void }).onConfirm();
    await settle();
    expect(held.file.music.tracks).toEqual([]);
    expect(held.deleted).toEqual([]);
  });

  it('keeps the track and warns when the list cannot be saved', async () => {
    withMusic({ tracks: [song('a')] });
    held.isWriteFailing = true;
    const screen = open();
    screen.result.requestRemove('a');
    (held.confirm.mock.calls[0][0] as { onConfirm: () => void }).onConfirm();
    await settle();
    expect(held.file.music.tracks).toHaveLength(1);
    expect(held.deleted).toEqual([]);
    expect(screen.result.message?.tone).toBe('warn');
  });
});

describe('the switches', () => {
  it('save Music during exams, Shuffle and Repeat, and a track and a built-in on or off', async () => {
    withMusic({ tracks: [song('a')], isOn: false, disabledBuiltinIds: [] });
    const screen = open();
    screen.result.setMusicOn(true);
    screen.result.setShuffle(true);
    screen.result.setRepeat('one');
    screen.result.setTrackOn('a', false);
    screen.result.setBuiltinOn('builtin-1', false);
    await settle();
    expect(held.file.music).toMatchObject({ isOn: true, isShuffleOn: true, repeat: 'one', disabledBuiltinIds: ['builtin-1'] });
    expect(held.file.music.tracks[0].isOn).toBe(false);
    expect(screen.result.message).toBeNull();
  });

  it('warns when a track switch cannot be saved, and the switch keeps its saved place', async () => {
    withMusic({ tracks: [song('a')] });
    held.isWriteFailing = true;
    const screen = open();
    screen.result.setTrackOn('a', false);
    await settle();
    expect(screen.result.message?.tone).toBe('warn');
    expect(screen.result.music.tracks[0].isOn).toBe(true);
  });

  // UI spec, "States of the Music screen": a failed save shows the warn note "Could not save that change". The track and
  // built-in switches do; Music during exams, Shuffle and Repeat go through saveMusicChoice, which swallows the error.
  it.each([
    ['Music during exams', (screen: ReturnType<typeof useMusicScreen>) => screen.setMusicOn(true)],
    ['Shuffle', (screen: ReturnType<typeof useMusicScreen>) => screen.setShuffle(true)],
    ['Repeat', (screen: ReturnType<typeof useMusicScreen>) => screen.setRepeat('one')],
  ])('warns when %s cannot be saved', async (_name, change) => {
    held.isWriteFailing = true;
    const screen = open();
    change(screen.result);
    await settle();
    expect(screen.result.message?.tone).toBe('warn');
  });

  it('warns that nothing will play when music is on and every track is off, and only then', () => {
    withMusic({ isOn: true, tracks: [song('a', false)], disabledBuiltinIds: ['builtin-1'] });
    expect(open().result).toMatchObject({ isNothingOn: true, playableCount: 0 });
    withMusic({ isOn: false, tracks: [song('a', false)], disabledBuiltinIds: ['builtin-1'] });
    expect(open().result.isNothingOn).toBe(false);
    withMusic({ isOn: true, tracks: [song('a', false)] });
    expect(open().result).toMatchObject({ isNothingOn: false, playableCount: 1 });
  });

  it('passes the offline state and whether a link exists, for the offline note', () => {
    held.isOffline = true;
    withMusic({ tracks: [song('a'), link('b')] });
    expect(open().result).toMatchObject({ isOffline: true, hasLink: true });
    withMusic({ tracks: [song('a')] });
    expect(open().result.hasLink).toBe(false);
  });

  it('is not ready while the preferences are read', () => {
    held.status = 'loading';
    expect(open().result.isReady).toBe(false);
  });
});

describe('the preview', () => {
  it('previews a built-in track or one of the person\'s own, whether or not its switch is on', () => {
    withMusic({ tracks: [song('a', false)], disabledBuiltinIds: ['builtin-1'] });
    const screen = open();
    screen.result.togglePreview('builtin-1');
    screen.result.togglePreview('a');
    expect(held.toggleTrackPreview).toHaveBeenNthCalledWith(1, { id: 'builtin-1', title: 'Piano', kind: 'builtin', source: 7 });
    expect(held.toggleTrackPreview).toHaveBeenNthCalledWith(2, { id: 'a', title: 'Song a', kind: 'file', source: 'music/a.mp3' });
  });

  it('does nothing for a track that is no longer in the list', () => {
    open().result.togglePreview('gone');
    expect(held.toggleTrackPreview).not.toHaveBeenCalled();
  });

  it('says a link needs the internet when offline, and does not start it', () => {
    held.isOffline = true;
    withMusic({ tracks: [link('b')] });
    const screen = open();
    screen.result.togglePreview('b');
    expect(held.toggleTrackPreview).not.toHaveBeenCalled();
    expect(screen.result.message).toEqual({ tone: 'warn', lines: ['Links need the internet.'] });
  });

  it('still lets a playing link be stopped when the phone goes offline', () => {
    held.isOffline = true;
    held.previewId = 'b';
    withMusic({ tracks: [link('b')] });
    open().result.togglePreview('b');
    expect(held.toggleTrackPreview).toHaveBeenCalledOnce();
  });

  it('hands the screen what is previewing', () => {
    held.previewId = 'a';
    withMusic({ tracks: [song('a')] });
    expect(open().result).toMatchObject({ previewId: 'a', previewPhase: 'playing' });
  });
});
