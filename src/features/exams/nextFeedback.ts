import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import type { ExamPrefs } from '@/features/preferences/preferenceTypes';
import { NEXT_TICK_SOURCE, NEXT_TICK_VOLUME } from './nextTickSound';

/**
 * What the phone does when the student goes to the next question (D-A8, D-A10): a light haptic tap (`selectionAsync`
 * on iPhone, the system's clock tick on Android) while Vibration is on, and a soft tick while Sound on Next is on.
 * iPhone's Low Power Mode silences haptics; that is accepted. The tick plays from its own small player, over the
 * music if there is any; whether it sounds on a silent phone is set by the exam screen's audio mode.
 */

let tickPlayer: AudioPlayer | null = null;

function attemptStep(what: string, work: () => void): void {
  try {
    work();
  } catch (error) {
    console.warn(`[reviewer] next tick not ${what}`, error);
  }
}

/**
 * Makes the tick's player for as long as the exam screen needs it, and returns the function that releases it.
 * Called with the screen's effect, so the player never outlives the screen.
 */
export function openNextTickPlayer(): () => void {
  let player: AudioPlayer;
  try {
    player = createAudioPlayer(NEXT_TICK_SOURCE);
    player.volume = NEXT_TICK_VOLUME;
  } catch (error) {
    console.warn('[reviewer] next tick not ready', error);
    return () => undefined;
  }
  tickPlayer = player;
  return () => {
    if (tickPlayer === player) tickPlayer = null;
    // Each step is guarded on its own, so one that throws never skips the next. `remove` only unregisters the player in
    // expo-audio; `release` frees the native player (see musicEngine).
    attemptStep('stopped', () => player.pause());
    attemptStep('removed', () => player.remove());
    attemptStep('released', () => player.release());
  };
}

function tapLightly(): void {
  const tap = Platform.OS === 'android' ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Clock_Tick) : Haptics.selectionAsync();
  // A phone with no haptics refuses; the question still changes.
  tap.catch(() => undefined);
}

function tick(): void {
  const player = tickPlayer;
  if (!player) return;
  try {
    // Back to the start first: a player that has finished does not play again from its end.
    // A seek that is refused changes nothing: the tick plays from where it is.
    player.seekTo(0).catch(() => undefined);
    player.play();
  } catch (error) {
    console.warn('[reviewer] next tick not played', error);
  }
}

export function playNextFeedback(prefs: Pick<ExamPrefs, 'isNextVibrationOn' | 'isNextSoundOn'>): void {
  if (prefs.isNextVibrationOn) tapLightly();
  if (prefs.isNextSoundOn) tick();
}
