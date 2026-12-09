import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { Redirect, router } from 'expo-router';
import { EmptyStateWithAction } from '@/components/EmptyStateWithAction';
import { PushedScreenHeader } from '@/components/PushedScreenHeader';
import { Screen } from '@/components/Screen';
import { isEarnPointsOn } from '@/features/points/earnPointsSwitch';
import { AdExplainerSheet } from '@/features/points/components/AdExplainerSheet';
import { DummyAdScreen } from '@/features/points/components/DummyAdScreen';
import { EarnFooter } from '@/features/points/components/EarnFooter';
import { EarnNoteView } from '@/features/points/components/EarnNoteView';
import { EarnStatusCard, EarnStatusCardSkeleton } from '@/features/points/components/EarnStatusCard';
import { WhyAdPointsSheet } from '@/features/points/components/WhyAdPointsSheet';
import { useEarnPoints } from '@/features/points/hooks/useEarnPoints';
import { describeStillFailingNote } from '@/features/points/retryPhase';
import { isMockAdAvailable } from '@/api/mock/mockAdMode';
import { color, font, space } from '@/theme/theme';

/** With Earn points switched off, a deep link to this page lands on the Points tab and nothing here runs. */
export default function EarnPointsRoute() {
  if (!isEarnPointsOn) return <Redirect href="/points" />;
  return <EarnPointsScreen />;
}

/**
 * Earn points: the ad round at a glance, one "Watch an ad" button, and what
 * happened to the point. All of the flow is in `useEarnPoints`; this is layout.
 * If the status cannot be read, the whole page says so and offers Try again.
 */
function EarnPointsScreen() {
  const earn = useEarnPoints();
  const [isWhyOpen, setIsWhyOpen] = useState(false);
  const { status, view } = earn;

  const hasNoStatus = status === null;
  const isOfflineHere = hasNoStatus && earn.statusPhase === 'offline';
  const hasFailed = hasNoStatus && earn.statusPhase === 'error';
  const isOff = status !== null && !status.enabled;
  const isLoading = hasNoStatus && earn.statusPhase === 'loading';

  return (
    <Screen>
      <PushedScreenHeader backLabel="Back" eyebrow="POINTS" title="Earn points" />

      {(isOfflineHere || hasFailed) && (
        <EmptyStateWithAction
          icon={isOfflineHere ? 'wifi' : 'error'}
          title={isOfflineHere ? "You're offline" : "Couldn't load this page"}
          subtitle={isOfflineHere ? 'Ads need the internet. You are offline.' : 'Something went wrong on our side. Try again in a moment.'}
          actionLabel="Try again"
          onAction={() => void earn.retryStatus()}
          isActionBusy={earn.statusRetryPhase === 'retrying'}
          note={describeStillFailingNote(isOfflineHere ? 'offline' : 'error', earn.statusRetryPhase)}
        />
      )}

      {isOff && (
        <EmptyStateWithAction
          icon="info"
          title="Ads are off for now"
          subtitle="Earning points with ads is not available right now. You can still buy points."
          actionLabel="Buy points"
          onAction={() => router.push('/points/buy')}
        />
      )}

      {(isLoading || (status !== null && status.enabled)) && (
        <>
          <ScrollView style={styles.flex} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            {status ? <EarnStatusCard status={status} /> : <EarnStatusCardSkeleton />}
            <EarnNoteView note={view?.note ?? null} />
            <Text style={styles.caption}>About 30 seconds. May play sound. Uses mobile data. Close it early and you get no point.</Text>
            <Pressable onPress={() => setIsWhyOpen(true)} accessibilityRole="button" hitSlop={6} style={styles.whyLink}>
              <Text style={styles.whyText}>Why ad points stay with you</Text>
            </Pressable>
          </ScrollView>
          {view ? (
            <EarnFooter footer={view.footer} onPress={earn.watch} />
          ) : (
            <EarnFooter footer={{ kind: 'button', label: 'Watch an ad', accessibilityLabel: 'Watch an ad', isBusy: false, isDisabled: true }} onPress={earn.watch} />
          )}
        </>
      )}

      {status !== null && (
        <AdExplainerSheet
          visible={earn.isExplainerOpen}
          unitsPerAd={status.unitsPerAd}
          adsPerWindow={status.adsPerWindow}
          windowHours={status.windowHours}
          isOffline={earn.statusPhase === 'offline'}
          onWatch={earn.acceptExplainer}
          onNotNow={earn.dismissExplainer}
        />
      )}
      <WhyAdPointsSheet visible={isWhyOpen} onClose={() => setIsWhyOpen(false)} />
      {isMockAdAvailable && <DummyAdScreen />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: space.gutter, paddingBottom: 16, gap: 14 },
  caption: { fontFamily: font.uiRegular, fontSize: 12.5, lineHeight: 18, color: color.inkMuted },
  whyLink: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  whyText: { fontFamily: font.rowTitle, fontSize: 13.5, color: color.primary, textDecorationLine: 'underline' },
});
