import React, { useEffect } from 'react';
import { finishPendingLevelReset } from '@/features/account/levelReset';
// The dummy API's storage, before anything sends a request (only when EXPO_PUBLIC_API_MOCK is on).
import '@/api/mock/setupMockServer';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { ScreenLogger } from '@/devLog/ScreenLogger';
import { Splash } from '@/components/Splash';
import { StartupError } from '@/components/StartupError';
import { DailyInspirationHost } from '@/features/inspiration/components/DailyInspirationHost';
import { TourHost } from '@/features/tour/TourHost';
import { TourUnderlay } from '@/features/tour/TourUnderlay';
import { useClearTopicExportsOnStart } from '@/features/questionImport/hooks/useClearTopicExportsOnStart';
import { RequiredUpdate } from '@/features/account/components/RequiredUpdate';
import { useRequiredUpdate } from '@/features/account/hooks/useRequiredUpdate';
import { questionScreenAnimation } from '@/features/questions/questionScreenAnimation';
import { OtaUpdateModal } from '@/components/OtaUpdateModal';
import { AccountProvider, useAccount } from '@/state/AccountProvider';
import { useLaunchUpdateHold, useOtaUpdates } from '@/state/otaUpdates';
import { PointsProvider, usePoints } from '@/state/PointsProvider';
import { useDatabaseReady } from '@/state/useDatabaseReady';
import { useServerClockSync } from '@/state/useServerClockSync';
import { useFontsReady } from '@/theme/useFontsReady';
import { color } from '@/theme/theme';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const areFontsReady = useFontsReady();
  const { status: databaseStatus, retryOpen } = useDatabaseReady();
  useClearTopicExportsOnStart();
  useServerClockSync();

  // The native splash lifts once the faces can draw; the drawn Splash takes over until the session is read.
  useEffect(() => {
    if (areFontsReady) void SplashScreen.hideAsync();
  }, [areFontsReady]);

  if (!areFontsReady) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        {/* Development only: one [screen] line in the console per route change. Not mounted in a release build. */}
        {__DEV__ && <ScreenLogger />}
        {databaseStatus === 'opening' && <Splash />}
        {databaseStatus === 'failed' && <StartupError message="Your reviewer data could not be opened on this phone." onRetry={retryOpen} />}
        {databaseStatus === 'ready' && (
          <PointsProvider>
            <AccountProvider>
              <RootNavigator />
            </AccountProvider>
          </PointsProvider>
        )}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/** One settle at a time, however often the effect below runs: a second call joins the first instead of asking `/me` and erasing again. */
let levelResetInFlight: ReturnType<typeof finishPendingLevelReset> | null = null;

function finishLevelResetOnce(accountId: string): ReturnType<typeof finishPendingLevelReset> {
  levelResetInFlight ??= finishPendingLevelReset(accountId).finally(() => {
    levelResetInFlight = null;
  });
  return levelResetInFlight;
}

/**
 * Which part of the app may show: sign-in when signed out, only the hand-over
 * when another person's reviewers are on the phone, setup until the account
 * has a name, then the app.
 * Protected groups mean no deep link or back gesture reaches the wrong one.
 */
function RootNavigator() {
  const { session, applyEducationLevel } = useAccount();
  const { applyServerBalance } = usePoints();
  const requiredUpdate = useRequiredUpdate();
  useOtaUpdates();

  // A level change whose erase was cut short (the app closed after the charge) is finished at the next signed-in open.
  const signedInAccountId = session.kind === 'signed_in' ? session.account.id : null;
  useEffect(() => {
    if (!signedInAccountId) return;
    finishLevelResetOnce(signedInAccountId)
      .then(async (change) => {
        if (!change) return;
        applyServerBalance(change.balanceUnits, change.sendableUnits);
        await applyEducationLevel(change.level, change.otherText);
      })
      .catch((error: unknown) => console.warn('[reviewer] level reset not finished', error));
  }, [signedInAccountId, applyEducationLevel, applyServerBalance]);

  // An empty phone (fresh install, cleared data) on the store build's own code: nobody is signed in and
  // the version check let it through. The splash waits briefly for the newest update, so it goes in
  // before sign-in rather than being asked for later. Null until both answers are in.
  const isDeciding = session.kind === 'loading' || requiredUpdate.kind === 'checking';
  const emptyPhone = isDeciding ? null : session.kind === 'signed_out' && requiredUpdate.kind === 'current';
  const isHoldingForUpdate = useLaunchUpdateHold(emptyPhone);

  if (isDeciding || isHoldingForUpdate) return <Splash />;
  if (requiredUpdate.kind === 'required') return <RequiredUpdate minimumVersion={requiredUpdate.minimumVersion} />;

  return (
    <>
      <TourUnderlay isActive={session.kind === 'signed_in'}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.canvas } }}>
          <Stack.Protected guard={session.kind === 'signed_out'}>
            <Stack.Screen name="(auth)" />
          </Stack.Protected>
          <Stack.Protected guard={session.kind === 'handover'}>
            <Stack.Screen name="handover" />
          </Stack.Protected>
          <Stack.Protected guard={session.kind === 'onboarding'}>
            <Stack.Screen name="onboarding" />
          </Stack.Protected>
          <Stack.Protected guard={session.kind === 'signed_in'}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="settings/index" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="settings/profile" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="settings/guide" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="settings/backup" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="settings/music" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="settings/data-summary" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="settings/whats-new" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="settings/help" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="settings/faq" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="settings/feedback" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="topic/[id]/index" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="topic/[id]/import" options={{ animation: 'slide_from_right' }} />
            {/* No edge swipe-back: it would fight the card's swipe right. Back and the Android back button stay. */}
            <Stack.Screen name="topic/[id]/flashcards" options={{ animation: 'slide_from_right', gestureEnabled: false }} />
            <Stack.Screen name="question/[id]" options={({ route }) => ({ animation: questionScreenAnimation(route.params) })} />
            <Stack.Screen name="templates/index" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="templates/subjects/[subjectKey]" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="templates/[id]/index" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="templates/[id]/import" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="notifications" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="points/history" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="points/earn" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="points/buy" options={{ animation: 'slide_from_right' }} />
            {/* No swipe-back mid-send: Back is blocked while a send is in flight. */}
            <Stack.Screen name="points/send" options={{ animation: 'slide_from_right', gestureEnabled: false }} />
            <Stack.Screen name="exams/[id]/index" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="exam/new" options={{ animation: 'slide_from_right' }} />
            {/* No swipe-back mid-exam: Quit asks first. */}
            <Stack.Screen name="exam/[id]/take" options={{ animation: 'slide_from_right', gestureEnabled: false }} />
            <Stack.Screen name="exam/[id]/results" options={{ animation: 'slide_from_right' }} />
          </Stack.Protected>
        </Stack>
      </TourUnderlay>
      {/* Over every screen of the signed-in app and nowhere else: not sign-in, setup, hand-over or the required update. */}
      {session.kind === 'signed_in' && <TourHost />}
      {/* The day's verse or quote over the first screen. Signed-in only, so never on sign-in, setup, hand-over or the required update. */}
      {session.kind === 'signed_in' && <DailyInspirationHost />}
      {/* An update has downloaded: restart, on any tab, with no way past it. Never on a pushed screen. */}
      <OtaUpdateModal inApp={session.kind === 'signed_in'} />
    </>
  );
}
