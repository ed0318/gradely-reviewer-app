import { AccessibilityInfo } from 'react-native';

/**
 * Says something to a screen reader that no control carries by itself: a
 * backup starting, cancelled, a file deleted. Alerts and modals are read by the
 * system, so they are not announced a second time.
 */
export function announceForScreenReader(message: string): void {
  AccessibilityInfo.announceForAccessibility(message);
}
