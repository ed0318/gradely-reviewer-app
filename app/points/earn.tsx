import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { BackBar } from '@/components/BackBar';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { PushedScreenHeader } from '@/components/PushedScreenHeader';
import { Screen } from '@/components/Screen';
import { AdExplainerSheet } from '@/features/points/components/AdExplainerSheet';
import { DummyAdScreen } from '@/features/points/components/DummyAdScreen';
import { EarnFooter } from '@/features/points/components/EarnFooter';
import { EarnNoteView } from '@/features/points/components/EarnNoteView';
import { EarnStatusCard, EarnStatusCardSkeleton } from '@/features/points/components/EarnStatusCard';
import { WhyAdPointsSheet } from '@/features/points/components/WhyAdPointsSheet';
import { useEarnPoints } from '@/features/points/hooks/useEarnPoints';
import { isMockAdAvailable } from '@/api/mock/mockAdMode';
import { color, font, space } from '@/theme/theme';

/**
 * Earn points: the ad round at a glance, one "Watch an ad" button, and what
 * happened to the point. All of the flow is in `useEarnPoints`; this is layout.
 * If the status cannot be read, the whole page says so and offers Try again.
 */
export default function EarnPointsScreen() {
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
      <BackBar label="Back" />
      <PushedScreenHeader eyebrow="POINTS" title="Earn points" />

      {(isOfflineHere || hasFailed) && (
        <View style={styles.problem}>
          <EmptyState
            icon={isOfflineHere ? 'wifi' : 'error'}
            title={isOfflineHere ? "You're offline" : "Couldn't load this page"}
            subtitle={isOfflineHere ? 'Ads need the internet. You are offline.' : 'Something went wrong on our side. Try again in a moment.'}
          />
          <Button label="Try again" variant="outline" onPress={() => void earn.retryStatus()} />
        </View>
      )}

      {isOff && (
        <View style={styles.problem}>
          <EmptyState icon="info" title="Ads are off for now" subtitle="Earning points with ads is not available right now. You can still buy points." />
          <Button label="Buy points" variant="outline" onPress={() => router.push('/points/buy')} />
        </View>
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
  problem: { flex: 1, paddingHorizontal: space.gutter, gap: 12, justifyContent: 'center' },
  content: { paddingHorizontal: space.gutter, paddingBottom: 16, gap: 14 },
  caption: { fontFamily: font.uiRegular, fontSize: 12.5, lineHeight: 18, color: color.inkMuted },
  whyLink: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  whyText: { fontFamily: font.rowTitle, fontSize: 13.5, color: color.primary, textDecorationLine: 'underline' },
});
