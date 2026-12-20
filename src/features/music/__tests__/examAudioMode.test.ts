import { beforeEach, describe, expect, it, vi } from 'vitest';

/** The audio session for the exam screen: music mode obeys the silent switch only while the music is the app's default. */

const held = vi.hoisted(() => ({ modes: [] as unknown[] }));
vi.mock('expo-audio', () => ({ setAudioModeAsync: async (mode: unknown) => void held.modes.push(mode) }));

const { applyMusicAudioMode, applyQuietAudioMode } = await import('../examAudioMode');

beforeEach(() => {
  held.modes.length = 0;
});

describe('the audio session', () => {
  it('plays in silent mode and takes the session once the person has chosen their music', async () => {
    await applyMusicAudioMode();
    expect(held.modes).toEqual([{ playsInSilentMode: true, interruptionMode: 'doNotMix', allowsRecording: false, shouldPlayInBackground: false }]);
  });

  it('takes the session but obeys the silent switch while the music is only the default', async () => {
    await applyMusicAudioMode({ respectSilentSwitch: true });
    expect(held.modes).toEqual([{ playsInSilentMode: false, interruptionMode: 'doNotMix', allowsRecording: false, shouldPlayInBackground: false }]);
  });

  it('mixes with other audio and obeys the silent switch in quiet mode', async () => {
    await applyQuietAudioMode();
    expect(held.modes).toEqual([{ playsInSilentMode: false, interruptionMode: 'mixWithOthers', allowsRecording: false, shouldPlayInBackground: false }]);
  });
});
