import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ExamMusicPlayer, type ExamMusicPlayerDeps, type ExamMusicSnapshot } from '../examMusicPlayer';
import type { PlayableTrack } from '../listPlayableTracks';
import type { MusicEngine, MusicEngineEvents } from '../musicEngine';

const track = (id: string, kind: PlayableTrack['kind'] = 'file'): PlayableTrack => ({ id, title: id.toUpperCase(), kind, source: kind === 'link' ? `https://example.com/${id}.mp3` : `music/${id}.mp3` });

type FakeEngine = MusicEngine & { calls: string[]; events: MusicEngineEvents };

function build(overrides: Partial<ExamMusicPlayerDeps> = {}) {
  let engine!: FakeEngine;
  let latest!: ExamMusicSnapshot;
  const failed: string[] = [];
  const played: string[] = [];
  const lengths: Array<[string, number]> = [];
  const player = new ExamMusicPlayer({
    tracks: [track('a'), track('b'), track('c')],
    repeat: 'all',
    isShuffleOn: false,
    random: () => 0,
    isOffline: () => false,
    createEngine: (events) => {
      const calls: string[] = [];
      engine = {
        calls,
        events,
        load: (source) => void calls.push(`load ${String(source)}`),
        play: () => void calls.push('play'),
        pause: () => void calls.push('pause'),
        fadeOutAndPause: () => void calls.push('fade'),
        release: () => void calls.push('release'),
        fadeOutAndRelease: () => void calls.push('fadeRelease'),
      };
      return engine;
    },
    resolveSource: (item) => String(item.source),
    onTrackFailed: (id) => void failed.push(id),
    onTrackPlayed: (id) => void played.push(id),
    onTrackDuration: (id, durationMs) => void lengths.push([id, durationMs]),
    onChange: (snapshot) => {
      latest = snapshot;
    },
    ...overrides,
  });
  return { player, engine: () => engine, snapshot: () => latest, failed, played, lengths };
}

const loads = (engine: FakeEngine) => engine.calls.filter((call) => call.startsWith('load')).map((call) => call.slice(5));
let setup: ReturnType<typeof build>;

describe('a track\'s length', () => {
  it('is handed on for the current track of the person\'s that has none saved', () => {
    setup = build({ tracks: [track('a'), track('b', 'link')] });
    setup.player.start();
    setup.engine().events.onDuration?.(192_000);
    expect(setup.lengths).toEqual([['a', 192_000]]);
  });

  it('is not handed on for a built-in track, or a track that already has one', () => {
    setup = build({ tracks: [{ ...track('a'), kind: 'builtin' }, { ...track('b'), durationMs: 5_000 }] });
    setup.player.start();
    setup.engine().events.onDuration?.(240_000);
    expect(setup.lengths).toEqual([]);
  });

  it('is not handed on after the player is disposed', () => {
    setup = build();
    setup.player.start();
    setup.player.dispose();
    setup.engine().events.onDuration?.(1_000);
    expect(setup.lengths).toEqual([]);
  });
});

describe('starting', () => {
  it('loads the first track but waits for the screen to say it may play', () => {
    setup = build();
    setup.player.start();
    expect(setup.engine().calls).toEqual(['load music/a.mp3', 'pause']);
    expect(setup.snapshot()).toMatchObject({ currentTrack: { id: 'a' }, position: 1, trackCount: 3, isLoading: false });
    setup.player.setCanPlay(true, false);
    expect(setup.engine().calls.at(-1)).toBe('play');
    expect(setup.snapshot().isLoading).toBe(true);
  });

  it('starts with the first track of the shuffled order when Shuffle is on', () => {
    setup = build({ isShuffleOn: true, random: () => 0 });
    setup.player.start();
    // With random 0 the shuffle swaps each place with the front, so a differs from the list order.
    expect(loads(setup.engine())[0]).not.toBe('music/a.mp3');
  });

  it('skips a first track that is a link while offline', () => {
    setup = build({ tracks: [track('a', 'link'), track('b')], isOffline: () => true });
    setup.player.start();
    expect(loads(setup.engine())).toEqual(['music/b.mp3']);
    expect(setup.snapshot().isSkippingLinks).toBe(true);
  });

  it('has nothing to play when every track is a link and the phone is offline', () => {
    setup = build({ tracks: [track('a', 'link')], isOffline: () => true });
    setup.player.start();
    expect(loads(setup.engine())).toEqual([]);
    expect(setup.snapshot()).toMatchObject({ isNothingPlayable: true, currentTrack: null });
  });
});

describe('what the screen allows', () => {
  beforeEach(() => {
    setup = build();
    setup.player.start();
    setup.player.setCanPlay(true, false);
  });

  it('pauses at once when the clock stops or the app goes to the background, and resumes after', () => {
    setup.player.setCanPlay(false, false);
    expect(setup.engine().calls.at(-1)).toBe('pause');
    setup.player.setCanPlay(true, false);
    expect(setup.engine().calls.at(-1)).toBe('play');
  });

  it('does not repeat a command the engine already has', () => {
    const before = setup.engine().calls.length;
    setup.player.setCanPlay(true, false);
    setup.player.setCanPlay(true, false);
    expect(setup.engine().calls).toHaveLength(before);
  });

  it('fades out when the exam is closing', () => {
    setup.player.setCanPlay(false, true);
    expect(setup.engine().calls.at(-1)).toBe('fade');
  });

  it('stays paused after Pause, however the screen changes, until Play', () => {
    setup.player.togglePlay();
    expect(setup.snapshot().isPausedByPerson).toBe(true);
    expect(setup.engine().calls.at(-1)).toBe('pause');
    setup.player.setCanPlay(false, false);
    setup.player.setCanPlay(true, false);
    expect(setup.engine().calls.at(-1)).toBe('pause');
    setup.player.togglePlay();
    expect(setup.engine().calls.at(-1)).toBe('play');
  });

  it('does not play while the clock is held, even after Play', () => {
    setup.player.setCanPlay(false, false);
    setup.player.togglePlay();
    setup.player.togglePlay();
    expect(setup.engine().calls.at(-1)).toBe('pause');
  });

  it('fades out and releases on dispose, and reports nothing after', () => {
    const onChange = vi.fn();
    setup = build({ onChange });
    setup.player.start();
    onChange.mockClear();
    setup.player.dispose();
    setup.player.dispose();
    setup.engine().events.onEnded();
    setup.engine().events.onFailed();
    setup.engine().events.onPlayingChange(true);
    expect(setup.engine().calls.filter((call) => call === 'fadeRelease')).toHaveLength(1);
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('moving between tracks', () => {
  beforeEach(() => {
    setup = build();
    setup.player.start();
    setup.player.setCanPlay(true, false);
  });

  it('plays on to the next track when one ends', () => {
    setup.engine().events.onEnded();
    expect(loads(setup.engine())).toEqual(['music/a.mp3', 'music/b.mp3']);
    expect(setup.engine().calls.at(-1)).toBe('play');
  });

  it('repeat all comes back to the first track after the last', () => {
    for (let index = 0; index < 3; index += 1) setup.engine().events.onEnded();
    expect(loads(setup.engine())).toEqual(['music/a.mp3', 'music/b.mp3', 'music/c.mp3', 'music/a.mp3']);
  });

  it('repeat off stops after the last track, and Play starts again from the first', () => {
    setup.player.setRepeat('off');
    for (let index = 0; index < 3; index += 1) setup.engine().events.onEnded();
    expect(loads(setup.engine())).toHaveLength(3);
    expect(setup.engine().calls.at(-1)).toBe('pause');
    setup.player.togglePlay();
    expect(loads(setup.engine()).at(-1)).toBe('music/a.mp3');
    expect(setup.engine().calls.at(-1)).toBe('play');
  });

  it('repeat one loads the same track again', () => {
    setup.player.setRepeat('one');
    setup.engine().events.onEnded();
    setup.engine().events.onEnded();
    expect(loads(setup.engine())).toEqual(['music/a.mp3', 'music/a.mp3', 'music/a.mp3']);
  });

  it('next and previous wrap, whatever Repeat says, and play even after Pause', () => {
    setup.player.setRepeat('off');
    setup.player.togglePlay();
    setup.player.previous();
    expect(loads(setup.engine()).at(-1)).toBe('music/c.mp3');
    expect(setup.snapshot().isPausedByPerson).toBe(false);
    expect(setup.engine().calls.at(-1)).toBe('play');
    setup.player.next();
    expect(loads(setup.engine()).at(-1)).toBe('music/a.mp3');
  });

  it('a shuffle keeps the playing track and orders the rest anew', () => {
    setup.player.next();
    setup.player.setShuffle(true);
    setup.engine().events.onEnded();
    expect(loads(setup.engine()).at(-1)).not.toBe('music/b.mp3');
    expect(setup.snapshot().currentTrack?.id).not.toBe('b');
  });
});

describe('a track that cannot play', () => {
  beforeEach(() => {
    setup = build();
    setup.player.start();
    setup.player.setCanPlay(true, false);
  });

  it('is marked, reported and passed over, with no notice', () => {
    setup.engine().events.onFailed();
    expect(setup.failed).toEqual(['a']);
    expect(setup.snapshot().failedTrackIds).toEqual(['a']);
    expect(setup.snapshot().currentTrack?.id).toBe('b');
    expect(setup.engine().calls.at(-1)).toBe('play');
    expect(setup.snapshot()).not.toHaveProperty('notice');
  });

  it('is not tried again when the list comes round', () => {
    setup.engine().events.onFailed();
    setup.engine().events.onEnded();
    setup.engine().events.onEnded();
    expect(loads(setup.engine())).toEqual(['music/a.mp3', 'music/b.mp3', 'music/c.mp3', 'music/b.mp3']);
  });

  it('clears its mark when it later plays', () => {
    setup.engine().events.onFailed();
    setup.engine().events.onPlayingChange(true);
    expect(setup.played).toEqual(['b']);
  });

  it('leaves nothing playing and says so when the last playable track fails', () => {
    setup.player.setRepeat('off');
    setup.engine().events.onFailed();
    setup.engine().events.onFailed();
    setup.engine().events.onFailed();
    expect(setup.snapshot()).toMatchObject({ isNothingPlayable: true, failedTrackIds: ['a', 'b', 'c'] });
    expect(setup.engine().calls.at(-1)).toBe('pause');
    // Pressing Play with nothing left to try does nothing.
    const before = setup.engine().calls.length;
    setup.player.togglePlay();
    expect(setup.engine().calls).toHaveLength(before);
  });

  it('is never repeated by Repeat one', () => {
    setup.player.setRepeat('one');
    setup.engine().events.onFailed();
    expect(setup.snapshot().currentTrack?.id).toBe('b');
  });
});

describe('links', () => {
  it('are passed over while offline and played when the phone is back', () => {
    let isOffline = true;
    setup = build({ tracks: [track('a'), track('b', 'link'), track('c')], isOffline: () => isOffline });
    setup.player.start();
    setup.player.setCanPlay(true, false);
    setup.engine().events.onEnded();
    expect(setup.snapshot().currentTrack?.id).toBe('c');
    isOffline = false;
    setup.engine().events.onEnded();
    setup.engine().events.onEnded();
    expect(loads(setup.engine())).toEqual(['music/a.mp3', 'music/c.mp3', 'music/a.mp3', 'https://example.com/b.mp3']);
    expect(setup.snapshot().isSkippingLinks).toBe(false);
  });

  it('are not marked as failed for want of the internet', () => {
    setup = build({ tracks: [track('a'), track('b', 'link')], isOffline: () => true });
    setup.player.start();
    setup.engine().events.onEnded();
    expect(setup.snapshot().failedTrackIds).toEqual([]);
    expect(setup.failed).toEqual([]);
  });
});

describe('telling the screen when sound is wanted', () => {
  const wanting = () => {
    const log: string[] = [];
    setup = build({ onWantsSoundChange: (wantsSound, { afterFade }) => void log.push(`${wantsSound ? 'wants' : 'stops'}${afterFade ? ' after fade' : ''}`) });
    // The order of the engine's own calls and the notices, in one list.
    const engine = () => setup.engine();
    return { log, engine };
  };

  it('asks for sound before the engine is told to play, once, and not again at the next track', () => {
    const { log, engine } = wanting();
    setup.player.start();
    expect(log).toEqual([]);
    const play = vi.spyOn(engine(), 'play').mockImplementation(() => void log.push('engine play'));
    setup.player.setCanPlay(true, false);
    expect(log).toEqual(['wants', 'engine play']);
    engine().events.onEnded();
    expect(log).toEqual(['wants', 'engine play', 'engine play']);
    play.mockRestore();
  });

  it('stops wanting sound for a pause by the person, the clock, and a list that has run out', () => {
    const { log } = wanting();
    setup.player.start();
    setup.player.setCanPlay(true, false);
    setup.player.togglePlay();
    setup.player.togglePlay();
    setup.player.setCanPlay(false, false);
    setup.player.setCanPlay(true, false);
    expect(log).toEqual(['wants', 'stops', 'wants', 'stops', 'wants']);
  });

  it('stops wanting sound when every track has failed', () => {
    const { log, engine } = wanting();
    setup = build({ tracks: [track('a')], onWantsSoundChange: (wantsSound) => void log.push(wantsSound ? 'wants' : 'stops') });
    setup.player.start();
    setup.player.setCanPlay(true, false);
    setup.engine().events.onFailed();
    expect(log).toEqual(['wants', 'stops']);
    void engine;
  });

  it('says the stop comes after the fade when the sitting ends or the player is let go', () => {
    const { log } = wanting();
    setup.player.start();
    setup.player.setCanPlay(true, false);
    setup.player.setCanPlay(false, true);
    expect(log).toEqual(['wants', 'stops after fade']);
    setup.player.setCanPlay(true, false);
    setup.player.dispose();
    expect(log).toEqual(['wants', 'stops after fade', 'wants', 'stops after fade']);
  });

  it('says nothing on dispose when it never wanted sound', () => {
    const { log } = wanting();
    setup.player.start();
    setup.player.dispose();
    expect(log).toEqual([]);
  });
});
