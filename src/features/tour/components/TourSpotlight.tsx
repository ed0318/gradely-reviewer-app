import React, { useEffect } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { usePathname } from 'expo-router';
import Animated, { FadeIn } from 'react-native-reanimated';
import { FIND_TIMEOUT_MS, useFindTimeout } from '../hooks/useFindTimeout';
import { useLitLink } from '../hooks/useLitLink';
import { useLitRect } from '../hooks/useLitRect';
import { isTargetOnScreen, tabBarCover } from '../isTargetOnScreen';
import { clearScreenLaidOut, dispatchTour, useHasScreenLaidOut, useTabBarHeight, type Rect } from '../store';
import { TourSpotlightBubble } from './TourSpotlightBubble';
import { TourSpotlightDim } from './TourSpotlightDim';

export { FIND_TIMEOUT_MS };
const PAD = 6;

const reportMissing = () => dispatchTour({ type: 'targetMissing' });

/**
 * Show me: the screen in front dimmed but for the next control to tap, with a bubble saying what to tap.
 * It never moves the screen and never taps. When the person taps a link that is not the last, the screen
 * changes, the next link is found on it and lit; the dim stays meanwhile.
 */
export function TourSpotlight() {
  const lit = useLitLink();
  const found = useLitRect(lit?.link ?? null);
  const pathname = usePathname();
  const tabBarHeight = useTabBarHeight();
  const hasScreenLaidOut = useHasScreenLaidOut(pathname);
  const { width, height } = useWindowDimensions();
  // A control outside the window, or under the tab bar, counts as missing, the same as one that never reported.
  const covered = found ? tabBarCover(pathname, found.target, tabBarHeight) : 0;
  const lightRect = found && isTargetOnScreen(found.rect, { width, height }, covered) ? found : null;
  const linkKey = lit?.link.target ?? null;

  // A control that never turns up (a search with no matches, a list that failed to load) gives the card back, with its note.
  // The wait starts with the link and starts again once the screen in front has laid out.
  useFindTimeout(lightRect === null && linkKey !== null, `${pathname}|${linkKey}|${hasScreenLaidOut}`, reportMissing);
  useEffect(() => clearScreenLaidOut, []);

  if (!lit) return null;
  const hole: Rect | null = lightRect
    ? { x: lightRect.rect.x - PAD, y: lightRect.rect.y - PAD, width: lightRect.rect.width + PAD * 2, height: lightRect.rect.height + PAD * 2 }
    : null;

  return (
    <Animated.View entering={FadeIn.duration(160)} style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <TourSpotlightDim hole={hole} onBack={() => dispatchTour({ type: 'expand' })} />
      {hole && lightRect && <TourSpotlightBubble step={lit.step} hint={lightRect.hint} hole={hole} window={{ width, height }} />}
    </Animated.View>
  );
}
