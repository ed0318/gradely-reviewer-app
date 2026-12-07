import React, { useCallback, useEffect, useRef } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackBar } from '@/components/BackBar';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { PushedScreenHeader } from '@/components/PushedScreenHeader';
import { Screen } from '@/components/Screen';
import { BalanceHeader } from '@/features/points/components/BalanceHeader';
import { HistoryControls } from '@/features/points/components/HistoryControls';
import { HistoryRowItem } from '@/features/points/components/HistoryRowItem';
import { usePointsHistory } from '@/features/points/hooks/usePointsHistory';
import type { HistoryRow } from '@/features/points/historyRows';
import { AttemptsPager } from '@/features/progress/components/AttemptsPager';
import { usePoints } from '@/state/PointsProvider';
import { color, font, space } from '@/theme/theme';

const keyOfRow = (row: HistoryRow) => String(row.id);
const renderRow = ({ item }: { item: HistoryRow }) => <HistoryRowItem row={item} />;

/**
 * Point history (mockup 10): the balance, then what the server has recorded,
 * ten rows to a page, newest or oldest first, filtered by exam name. Reads the
 * server, so offline it says so and offers to try again.
 */
export default function PointsHistoryScreen() {
  const { balanceUnits } = usePoints();
  const history = usePointsHistory();
  const { bottom } = useSafeAreaInsets();
  // `navigate` returns to the Points tab if it is already open underneath, instead of stacking another.
  const getPoints = useCallback(() => router.navigate('/points'), []);
  const hasProblem = history.status === 'offline' || history.status === 'error';
  const listRef = useRef<FlashListRef<HistoryRow>>(null);
  // A new search, order or page starts at its first row, not where the old list was scrolled to.
  useEffect(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [history.rows]);

  return (
    <Screen>
      <BackBar label="Back" />
      <PushedScreenHeader eyebrow="POINTS" title="History" />
      <BalanceHeader balanceUnits={balanceUnits} onGetPoints={getPoints} />
      <HistoryControls
        sort={history.sort}
        searchText={history.searchText}
        countText={history.countText}
        onChangeSort={history.setSort}
        onChangeSearch={history.setSearchText}
      />
      <View style={styles.body}>
        {history.status === 'loading' && <ActivityIndicator style={styles.loading} color={color.primary} accessibilityLabel="Loading history" />}
        {hasProblem && (
          <View style={styles.problem}>
            <EmptyState
              icon={history.status === 'offline' ? 'wifi' : 'error'}
              title={history.status === 'offline' ? "You're offline" : "Couldn't load your history"}
              subtitle={history.status === 'offline' ? 'Your points history lives on our server. Connect to the internet and try again.' : 'Something went wrong on our side. Try again in a moment.'}
            />
            <Button label="Try again" variant="outline" onPress={history.retry} />
          </View>
        )}
        {history.isEmpty && (
          <Text style={styles.empty}>{history.isFiltered ? `Nothing matches “${history.searchTerm}”.` : 'No points history yet. Your purchases, ads, sent and received points, and exams show up here.'}</Text>
        )}
        {history.status === 'ready' && !history.isEmpty && (
          <FlashList
            ref={listRef}
            data={history.rows}
            keyExtractor={keyOfRow}
            renderItem={renderRow}
            contentContainerStyle={styles.list}
            style={history.isFetching ? styles.fetching : undefined}
            refreshing={history.isRefreshing}
            onRefresh={history.refresh}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>
      {history.status === 'ready' && !history.isEmpty && <AttemptsPager paging={history.paging} onPrevious={history.goToPrevious} onNext={history.goToNext} style={{ paddingBottom: Math.max(bottom, 8) }} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1 },
  list: { paddingHorizontal: space.gutter, paddingTop: 4 },
  fetching: { opacity: 0.55 },
  loading: { marginTop: 40 },
  problem: { flex: 1, paddingHorizontal: space.gutter, gap: 12, justifyContent: 'center' },
  empty: { paddingVertical: 32, paddingHorizontal: space.gutter, textAlign: 'center', fontFamily: font.uiRegular, fontSize: 14, color: color.inkMuted },
});
