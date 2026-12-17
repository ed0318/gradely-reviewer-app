import { Platform, Vibration } from 'react-native';

/** A short pulse. iOS ignores the length and buzzes for about 400 ms, so there is none there. */
const NEXT_VIBRATION_MS = 20;

/** What the phone does when the student goes to the next question: a short vibration on Android while the switch in Settings › Notifications is on (iOS has none until haptics). */
export function playNextFeedback(isVibrationOn: boolean): void {
  if (!isVibrationOn || Platform.OS !== 'android') return;
  Vibration.vibrate(NEXT_VIBRATION_MS);
}
