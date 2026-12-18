import { beforeEach, describe, expect, it, vi } from 'vitest';

const native = vi.hoisted(() => ({
  os: 'android',
  selection: vi.fn(async () => undefined),
  androidHaptic: vi.fn(async () => undefined),
  play: vi.fn(),
  seekTo: vi.fn(async () => undefined),
  remove: vi.fn(),
  createAudioPlayer: vi.fn(),
}));
vi.mock('react-native', () => ({ Platform: { get OS() { return native.os; } } }));
vi.mock('expo-haptics', () => ({
  selectionAsync: native.selection,
  performAndroidHapticsAsync: native.androidHaptic,
  AndroidHaptics: { Clock_Tick: 'clock-tick' },
}));
vi.mock('expo-audio', () => ({ createAudioPlayer: native.createAudioPlayer }));
vi.mock('../nextTickSound', () => ({ NEXT_TICK_SOURCE: 7, NEXT_TICK_VOLUME: 0.6 }));

const { playNextFeedback, openNextTickPlayer } = await import('../nextFeedback');

const BOTH_OFF = { isNextVibrationOn: false, isNextSoundOn: false };

beforeEach(() => {
  native.os = 'android';
  for (const mock of [native.selection, native.androidHaptic, native.play, native.seekTo, native.remove, native.createAudioPlayer]) mock.mockClear();
  native.createAudioPlayer.mockImplementation(() => ({ volume: 1, play: native.play, seekTo: native.seekTo, remove: native.remove }));
});

describe('the haptic tap on Next', () => {
  it('is the system clock tick on Android', () => {
    playNextFeedback({ ...BOTH_OFF, isNextVibrationOn: true });
    expect(native.androidHaptic).toHaveBeenCalledWith('clock-tick');
    expect(native.selection).not.toHaveBeenCalled();
  });

  it('is a light selection tap on iPhone', () => {
    native.os = 'ios';
    playNextFeedback({ ...BOTH_OFF, isNextVibrationOn: true });
    expect(native.selection).toHaveBeenCalledTimes(1);
    expect(native.androidHaptic).not.toHaveBeenCalled();
  });

  it('does nothing while the Vibration switch is off', () => {
    playNextFeedback(BOTH_OFF);
    expect(native.androidHaptic).not.toHaveBeenCalled();
    expect(native.selection).not.toHaveBeenCalled();
  });

  it('does not let a phone without haptics break the question change', async () => {
    native.androidHaptic.mockRejectedValueOnce(new Error('no haptics'));
    expect(() => playNextFeedback({ ...BOTH_OFF, isNextVibrationOn: true })).not.toThrow();
    await Promise.resolve();
  });
});

describe('the tick on Next', () => {
  it('plays from the start at 60% volume while the exam screen holds its player', () => {
    const release = openNextTickPlayer();
    expect(native.createAudioPlayer).toHaveBeenCalledWith(7);
    expect(native.createAudioPlayer.mock.results[0].value.volume).toBe(0.6);
    playNextFeedback({ ...BOTH_OFF, isNextSoundOn: true });
    playNextFeedback({ ...BOTH_OFF, isNextSoundOn: true });
    expect(native.seekTo).toHaveBeenCalledWith(0);
    expect(native.play).toHaveBeenCalledTimes(2);
    release();
  });

  it('stays silent while Sound on Next is off, even with a player', () => {
    const release = openNextTickPlayer();
    playNextFeedback(BOTH_OFF);
    expect(native.play).not.toHaveBeenCalled();
    release();
  });

  it('is released with the screen, and then plays nothing', () => {
    const release = openNextTickPlayer();
    release();
    expect(native.remove).toHaveBeenCalledTimes(1);
    playNextFeedback({ ...BOTH_OFF, isNextSoundOn: true });
    expect(native.play).not.toHaveBeenCalled();
  });

  it('does not stop the exam when the player cannot be made', () => {
    native.createAudioPlayer.mockImplementation(() => {
      throw new Error('no audio');
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const release = openNextTickPlayer();
    expect(() => playNextFeedback({ ...BOTH_OFF, isNextSoundOn: true })).not.toThrow();
    expect(() => release()).not.toThrow();
    warn.mockRestore();
  });
});
