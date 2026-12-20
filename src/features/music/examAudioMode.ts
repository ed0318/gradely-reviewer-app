import { setAudioModeAsync } from 'expo-audio';
import { MUSIC_FADE_MS } from './musicEngine';

/**
 * The phone's audio session while an exam is on screen (D-B4). Neither mode records or plays in the background.
 *
 *  - Music is playing or ready to: our audio takes the session (`doNotMix`: another app's music pauses, as with any
 *    player). Once the person has changed a music setting themselves it plays with the silent switch on, because they
 *    chose to hear it. While they have not (music is only the app's default, on from the start), it obeys the switch.
 *  - Music is off: our sounds mix with whatever the person is already playing and obey the silent switch, so the
 *    Next tick never stops their Spotify and never sounds on a silent phone.
 *
 * Set when the exam screen opens (the ad SDK may have changed the session since, D-B3) and put back when it closes.
 */

const MUSIC_MODE = { playsInSilentMode: true, interruptionMode: 'doNotMix', allowsRecording: false, shouldPlayInBackground: false } as const;
const DEFAULT_MUSIC_MODE = { ...MUSIC_MODE, playsInSilentMode: false } as const;
const QUIET_MODE = { playsInSilentMode: false, interruptionMode: 'mixWithOthers', allowsRecording: false, shouldPlayInBackground: false } as const;

/** Changes are made one after the other, so the last one asked for is the one that stands. */
let queue: Promise<void> = Promise.resolve();

function applyMode(mode: typeof MUSIC_MODE | typeof DEFAULT_MUSIC_MODE | typeof QUIET_MODE): Promise<void> {
  queue = queue.then(async () => {
    try {
      await setAudioModeAsync(mode);
    } catch (error) {
      // A session that cannot be set leaves the sound as the system has it; the exam goes on.
      console.warn('[reviewer] audio mode not set', error);
    }
  });
  return queue;
}

let pendingQuiet: ReturnType<typeof setTimeout> | null = null;
const cancelPendingQuiet = () => {
  if (pendingQuiet !== null) clearTimeout(pendingQuiet);
  pendingQuiet = null;
};

/** `respectSilentSwitch`: the music is still the app's default, not the person's choice. */
export const applyMusicAudioMode = (options: { respectSilentSwitch?: boolean } = {}): Promise<void> => {
  cancelPendingQuiet();
  return applyMode(options.respectSilentSwitch ? DEFAULT_MUSIC_MODE : MUSIC_MODE);
};

/**
 * Also what the rest of the app runs in: the exam screen's closing step. With `afterFade` it waits for the music's
 * fade-out to finish (else an iPhone on silent would cut the fade off), and a new exam screen's music mode cancels it.
 */
export function applyQuietAudioMode(options: { afterFade?: boolean } = {}): Promise<void> {
  cancelPendingQuiet();
  if (!options.afterFade) return applyMode(QUIET_MODE);
  pendingQuiet = setTimeout(() => {
    pendingQuiet = null;
    void applyMode(QUIET_MODE);
  }, MUSIC_FADE_MS);
  return Promise.resolve();
}
