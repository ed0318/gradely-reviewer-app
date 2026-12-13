import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Alert } from 'react-native';
import { isDummyAdWaiting, registerDummyAdScreen, settleDummyAd, subscribeToDummyAd } from '@/api/mock/mockAdSheetBridge';
import { monotonicNow } from '@/lib/serverClock';

/** The fake ad runs this long (spec D15). */
export const DUMMY_AD_SECONDS = 15;

/**
 * DEV ONLY: whether the fake ad should be on screen. The screen is registered
 * with the bridge for as long as it is mounted; while the gateway is waiting on
 * it, the ad is open.
 */
export function useDummyAdOpen(): boolean {
  useEffect(() => registerDummyAdScreen(), []);
  return useSyncExternalStore(subscribeToDummyAd, isDummyAdWaiting);
}

/**
 * DEV ONLY: the countdown of one fake ad. Used by the content that mounts when
 * the ad opens, so every ad starts again from 15. Closing before the end asks
 * first and earns nothing; closing after it earns. The one interval is cleared
 * when the countdown ends or the ad leaves.
 */
export function useDummyAdCountdown() {
  const [secondsLeft, setSecondsLeft] = useState(DUMMY_AD_SECONDS);
  const secondsLeftRef = useRef(secondsLeft);
  useEffect(() => {
    secondsLeftRef.current = secondsLeft;
  });

  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(`Ad started. It ends in ${DUMMY_AD_SECONDS} seconds.`);
    const endsAt = monotonicNow() + DUMMY_AD_SECONDS * 1000;
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((endsAt - monotonicNow()) / 1000));
      setSecondsLeft(left);
      if (left === 0) {
        clearInterval(timer);
        AccessibilityInfo.announceForAccessibility('Ad finished. You can close it now.');
      }
    }, 250);
    return () => clearInterval(timer);
  }, []);

  const isDone = secondsLeft === 0;
  const requestClose = useCallback(() => {
    if (secondsLeftRef.current === 0) return settleDummyAd('earned');
    // The countdown keeps running behind the alert; if it finished by the time "Close ad" is tapped, that still counts.
    Alert.alert('Close the ad?', 'You will not get the point.', [
      { text: 'Keep watching', style: 'cancel' },
      { text: 'Close ad', style: 'destructive', onPress: () => settleDummyAd(secondsLeftRef.current === 0 ? 'earned' : 'closed_early') },
    ]);
  }, []);

  return { secondsLeft, isDone, requestClose };
}
