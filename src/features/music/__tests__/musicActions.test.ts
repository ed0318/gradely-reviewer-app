import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { listFakeFiles, readFakeFile, resetFakeFileSystem, writeFakeFile } from '../../backup/__tests__/fakeFileSystem';

vi.mock('expo-file-system', () => import('../../backup/__tests__/fakeFileSystem'));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
let idCount = 0;
vi.mock('@/lib/ids', () => ({ createId: () => `id${(idCount += 1)}` }));
vi.mock('@/lib/serverClock', () => ({ serverNow: () => 1_000 }));

const actions = await import('../musicActions');
const files = await import('../musicFiles');
const { readPreferences } = await import('@/features/preferences/preferenceFiles');
const { saveInspirationChoice } = await import('@/features/preferences/preferenceActions');
const { MAX_MUSIC_FILE_BYTES } = await import('../musicLimits');

const MUSIC_FOLDER = 'file:///documents/music/';
const cached = (name: string, text = 'audio') => {
  const uri = `file:///cache/${name}`;
  writeFakeFile(uri, text);
  return { uri, name };
};

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  resetFakeFileSystem();
  idCount = 0;
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => warn.mockRestore());

describe('adding songs from the phone', () => {
  it('moves each into Documents/music under a new name and keeps its title', async () => {
    const outcome = await actions.addMusicFiles([cached('Study Mix.mp3', 'one'), cached('Calm.M4A', 'two')]);
    expect(outcome.refused).toEqual([]);
    expect(outcome.added.map((track) => track.source)).toEqual(['music/id1.mp3', 'music/id2.m4a']);
    expect(listFakeFiles(MUSIC_FOLDER)).toEqual([`${MUSIC_FOLDER}id1.mp3`, `${MUSIC_FOLDER}id2.m4a`]);
    expect(readFakeFile(`${MUSIC_FOLDER}id1.mp3`)).toBe('one');
    // The cached copy is gone, so nothing is kept twice.
    expect(listFakeFiles('file:///cache/')).toEqual([]);
    const { music } = await readPreferences();
    expect(music.tracks).toMatchObject([
      { id: 'id1', kind: 'file', title: 'Study Mix', isOn: true, addedAt: 1_000 },
      { id: 'id2', kind: 'file', title: 'Calm' },
    ]);
  });

  it('refuses a file over 25 MB and leaves nothing behind, while the others go in', async () => {
    const big = cached('big.mp3', 'x'.repeat(MAX_MUSIC_FILE_BYTES + 1));
    const outcome = await actions.addMusicFiles([big, cached('small.mp3')]);
    expect(outcome.refused).toEqual([{ name: 'big.mp3', reason: 'too_big' }]);
    expect(outcome.added).toHaveLength(1);
    expect(listFakeFiles('file:///cache/')).toEqual([]);
    expect(listFakeFiles(MUSIC_FOLDER)).toHaveLength(1);
  });

  it('takes the 30th song and refuses the 31st', async () => {
    const thirty = Array.from({ length: 30 }, (_, index) => cached(`s${index}.mp3`));
    expect((await actions.addMusicFiles(thirty)).added).toHaveLength(30);
    const outcome = await actions.addMusicFiles([cached('one-more.mp3')]);
    expect(outcome.added).toEqual([]);
    expect(outcome.refused).toEqual([{ name: 'one-more.mp3', reason: 'too_many' }]);
    expect(listFakeFiles(MUSIC_FOLDER)).toHaveLength(30);
    expect(listFakeFiles('file:///cache/')).toEqual([]);
    expect((await readPreferences()).music.tracks).toHaveLength(30);
  });

  it('counts songs picked together against the cap too', async () => {
    const thirtyTwo = Array.from({ length: 32 }, (_, index) => cached(`s${index}.mp3`));
    const outcome = await actions.addMusicFiles(thirtyTwo);
    expect(outcome.added).toHaveLength(30);
    expect(outcome.refused.map((refusal) => refusal.reason)).toEqual(['too_many', 'too_many']);
  });

  it('counts links toward the 100 in all', async () => {
    for (let index = 0; index < 100; index += 1) await actions.addMusicLink(`https://example.com/${index}.mp3`);
    const outcome = await actions.addMusicFiles([cached('late.mp3')]);
    expect(outcome.refused).toEqual([{ name: 'late.mp3', reason: 'list_full' }]);
  });

  it('removes the half-made copy and says the copy failed when the move fails', async () => {
    const { File } = await import('expo-file-system');
    const move = vi.spyOn(File.prototype, 'moveSync').mockImplementation(() => {
      throw new Error('disk full');
    });
    const outcome = await actions.addMusicFiles([cached('a.mp3')]);
    move.mockRestore();
    expect(outcome.refused).toEqual([{ name: 'a.mp3', reason: 'copy_failed' }]);
    expect(listFakeFiles('file:///cache/')).toEqual([]);
    expect((await readPreferences()).music.tracks).toEqual([]);
  });

  it('removes the copy when the list cannot be saved', async () => {
    const { File } = await import('expo-file-system');
    const write = vi.spyOn(File.prototype, 'write').mockImplementation(() => {
      throw new Error('disk full');
    });
    const outcome = await actions.addMusicFiles([cached('a.mp3')]);
    write.mockRestore();
    expect(outcome.refused).toEqual([{ name: 'a.mp3', reason: 'copy_failed' }]);
    expect(listFakeFiles(MUSIC_FOLDER)).toEqual([]);
  });

  it('clears the cached copy when its size cannot be read', async () => {
    const { File } = await import('expo-file-system');
    const size = vi.spyOn(File.prototype, 'size', 'get').mockImplementation(() => {
      throw new Error('unreadable');
    });
    const outcome = await actions.addMusicFiles([cached('a.mp3')]);
    size.mockRestore();
    expect(outcome.refused).toEqual([{ name: 'a.mp3', reason: 'copy_failed' }]);
    expect(listFakeFiles('file:///cache/')).toEqual([]);
  });

  it('refuses a picked file that is no longer there', async () => {
    const outcome = await actions.addMusicFiles([{ uri: 'file:///cache/gone.mp3', name: 'gone.mp3' }]);
    expect(outcome.refused).toEqual([{ name: 'gone.mp3', reason: 'copy_failed' }]);
  });
});

describe('adding links', () => {
  it('saves a good link with a title from its name', async () => {
    const outcome = await actions.addMusicLink('https://example.com/Lofi%20Beats.mp3');
    expect(outcome).toMatchObject({ ok: true, track: { kind: 'link', title: 'Lofi Beats', source: 'https://example.com/Lofi%20Beats.mp3', isOn: true } });
    expect((await readPreferences()).music.tracks).toHaveLength(1);
  });

  it('says why a link was refused and saves nothing', async () => {
    expect(await actions.addMusicLink('http://example.com/a.mp3')).toEqual({ ok: false, reason: 'not_https' });
    expect(await actions.addMusicLink('https://open.spotify.com/track/1')).toEqual({ ok: false, reason: 'streaming_service' });
    expect(await actions.addMusicLink('https://example.com/page')).toEqual({ ok: false, reason: 'invalid' });
    expect((await readPreferences()).music.tracks).toEqual([]);
  });

  it('refuses the same link twice', async () => {
    await actions.addMusicLink('https://example.com/a.mp3');
    expect(await actions.addMusicLink('https://example.com/a.mp3')).toEqual({ ok: false, reason: 'duplicate' });
    expect((await readPreferences()).music.tracks).toHaveLength(1);
  });

  it('refuses the 101st entry', async () => {
    for (let index = 0; index < 100; index += 1) await actions.addMusicLink(`https://example.com/${index}.mp3`);
    expect(await actions.addMusicLink('https://example.com/extra.mp3')).toEqual({ ok: false, reason: 'list_full' });
    expect((await readPreferences()).music.tracks).toHaveLength(100);
  });
});

describe('removing a track', () => {
  it('deletes the app copy of a song, and nothing else', async () => {
    const { added } = await actions.addMusicFiles([cached('a.mp3'), cached('b.mp3')]);
    await actions.removeMusicTrack(added[0].id);
    expect(listFakeFiles(MUSIC_FOLDER)).toEqual([`${MUSIC_FOLDER}id2.mp3`]);
    expect((await readPreferences()).music.tracks.map((track) => track.id)).toEqual(['id2']);
  });

  it('only takes a link off the list', async () => {
    const link = await actions.addMusicLink('https://example.com/a.mp3');
    if (!link.ok) throw new Error('expected the link to be added');
    await actions.removeMusicTrack(link.track.id);
    expect((await readPreferences()).music.tracks).toEqual([]);
  });

  it('does nothing for a track that is already gone', async () => {
    await actions.addMusicFiles([cached('a.mp3')]);
    await actions.removeMusicTrack('nope');
    expect((await readPreferences()).music.tracks).toHaveLength(1);
    expect(listFakeFiles(MUSIC_FOLDER)).toHaveLength(1);
  });
});

describe('the music choices', () => {
  it('save without touching the other preferences, and keep a change made at the same time', async () => {
    await Promise.all([actions.saveMusicChoice({ isOn: true, repeat: 'one' }), saveInspirationChoice({ isOn: false })]);
    const read = await readPreferences();
    expect(read.music).toMatchObject({ isOn: true, repeat: 'one', isShuffleOn: false });
    expect(read.inspiration.isOn).toBe(false);
  });
});

describe('the erase', () => {
  it('deletes every copied song, and only those', async () => {
    await actions.addMusicFiles([cached('a.mp3'), cached('b.mp3')]);
    writeFakeFile('file:///documents/profile/avatar.jpg', 'photo');
    files.deleteAllMusicFiles();
    expect(listFakeFiles(MUSIC_FOLDER)).toEqual([]);
    expect(readFakeFile('file:///documents/profile/avatar.jpg')).toBe('photo');
  });

  it('is quiet when there is no music folder, and never throws', () => {
    expect(() => files.deleteAllMusicFiles()).not.toThrow();
  });
});
