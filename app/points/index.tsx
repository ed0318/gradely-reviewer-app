import React, { useRef } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Button } from '@/components/Button';
import { InfoNote } from '@/components/InfoNote';
import { PushedScreenHeader } from '@/components/PushedScreenHeader';
import { Screen } from '@/components/Screen';
import { PointsActionList } from '@/features/points/components/PointsActionList';
import { PointsBalanceCard } from '@/features/points/components/PointsBalanceCard';
import { UserIdRow } from '@/features/points/components/UserIdRow';
import { usePointsHub } from '@/features/points/hooks/usePointsHub';
import { TourScrollContext, useScrollViewScroller } from '@/features/tour/TourScrollContext';
import { SEASON_ART } from '@/theme/seasonArt';
import { color, space } from '@/theme/theme';

/**
 * Points (a pushed screen, opened from the points pill in every tab's header): what you have and how much of it can be sent, then Earn,
 * Buy and History. Pull down to read the server again. The cached numbers show
 * at once and offline; Earn is hidden when the server has ads switched off, and
 * altogether while EXPO_PUBLIC_EARN_POINTS is off.
 */
export default function PointsScreen() {
  const hub = usePointsHub();
  // Show me scrolls Buy points or Send points into view when a short phone or large text pushes them below the fold.
  const scrollRef = useRef<ScrollView>(null);
  const tourScroller = useScrollViewScroller(scrollRef);
  const openHistory = () => router.push('/points/history');

  return (
    <Screen>
      <PushedScreenHeader backLabel="Back" eyebrow="POINTS" title="Points" />
      <TourScrollContext.Provider value={tourScroller}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={[styles.content, SEASON_ART && styles.contentBelowCorner]}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={hub.isRefreshing} onRefresh={() => void hub.refresh()} tintColor={color.primary} colors={[color.primary]} />}
        >
          {hub.hasLoadFailed && (
            <View style={styles.problem}>
              <InfoNote icon="error" tone="danger" text="Could not load your points. Something went wrong on our side. Try again in a moment." />
              <Button label="Try again" variant="outline" onPress={() => void hub.retry()} />
            </View>
          )}
          <PointsBalanceCard
            balanceUnits={hub.balanceUnits}
            sendableUnits={hub.sendableUnits}
            isOffline={hub.isOffline}
            checkedAt={hub.balanceCheckedAt}
            onOpenHistory={openHistory}
          />
          <PointsActionList
            adStatus={hub.adStatus}
            isOffline={hub.isOffline}
            sendableUnits={hub.sendableUnits}
            cheapestPrice={hub.cheapestPrice}
            onEarn={() => router.push('/points/earn')}
            onBuy={() => router.push('/points/buy')}
            onSend={() => router.push('/points/send')}
          />
          <UserIdRow />
        </ScrollView>
      </TourScrollContext.Provider>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.gutter, paddingTop: 8, paddingBottom: 32, gap: space.section },
  // The season's corner hangs 10pt above the balance card, inside the scroll area, so it needs the room.
  contentBelowCorner: { paddingTop: 10 },
  problem: { gap: 10 },
});
