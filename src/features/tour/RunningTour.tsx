import React from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TourDock } from './components/TourDock';
import { TourFinishedCard } from './components/TourFinishedCard';
import { TourHandle } from './components/TourHandle';
import { TourSpotlight } from './components/TourSpotlight';
import { TourStepCard } from './components/TourStepCard';
import { TourStepList } from './components/TourStepList';
import { TourWelcomeCard } from './components/TourWelcomeCard';
import { confirmSkipTour } from './confirmSkipTour';
import { useCardReturn } from './hooks/useCardReturn';
import { useScreenReader } from './hooks/useScreenReader';
import { useTourProgress } from './hooks/useTourProgress';
import { resolveLink } from './resolveLink';
import { dispatchTour, useTabBarHeight, useTour } from './store';
import { TOUR_STEPS } from './steps';
import { isTabPath, isTourHiddenOn } from './tourScreens';

/** The tab bar's usual height (52 and the home indicator, as `TabBar` draws it), until it reports its own. */
const TAB_BAR_FALLBACK_HEIGHT = 52;

/** The tour, drawn over the app: whichever card or overlay the machine is in. Everything but the welcome card and the dim lets the screen below work. */
export function RunningTour({ firstName }: { firstName: string }) {
  const tour = useTour();
  const pathname = usePathname();
  const progress = useTourProgress(tour.mode, pathname);
  const isScreenReaderOn = useScreenReader();
  const insets = useSafeAreaInsets();
  const tabBarHeight = useTabBarHeight();
  const step = TOUR_STEPS[tour.step];
  const isDone = !!(step?.done && progress && step.done(progress));
  useCardReturn(tour, step, pathname);

  if (isTourHiddenOn(pathname)) return null;

  const bar = tabBarHeight > 0 ? tabBarHeight : TAB_BAR_FALLBACK_HEIGHT + Math.max(insets.bottom, 10);
  const bottom = (isTabPath(pathname) ? bar : insets.bottom) + 8;
  const confirmSkip = () => confirmSkipTour(tour.auto);
  // Show me only points: it never moves the screen. What to tap is the next link on the screen in front.
  const { hint } = step ? resolveLink(step, pathname).link : { hint: null };
  const hintText = hint ? `${hint.title}. ${hint.body}` : null;
  const showMe = () => {
    if (!step) return;
    // Read out rather than drawn: the dimming's cut-out means nothing to a screen reader, and the card stays.
    if (isScreenReaderOn) {
      if (hintText) AccessibilityInfo.announceForAccessibility(hintText);
      return;
    }
    dispatchTour({ type: 'showMe' });
  };

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {tour.mode === 'welcome' && <TourWelcomeCard firstName={firstName} />}
      {tour.mode === 'card' && step && (
        <TourDock bottom={bottom}>
          <TourStepCard
            index={tour.step}
            step={step}
            isDone={isDone}
            isMissed={tour.missed}
            screenReaderHint={isScreenReaderOn ? hintText : null}
            onShowMe={showMe}
            onClose={confirmSkip}
          />
        </TourDock>
      )}
      {tour.mode === 'list' && (
        <TourDock bottom={bottom}>
          <TourStepList current={tour.step} progress={progress} onClose={confirmSkip} />
        </TourDock>
      )}
      {tour.mode === 'spotlight' && <TourSpotlight />}
      {tour.mode === 'handle' && <TourHandle index={tour.step} isDone={isDone} />}
      {tour.mode === 'finished' && (
        <TourDock bottom={bottom}>
          <TourFinishedCard />
        </TourDock>
      )}
    </View>
  );
}
