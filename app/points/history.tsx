import React, { useCallback, useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { router } from 'expo-router';
import { EmptyStateWithAction } from '@/components/EmptyStateWithAction';
import { PushedScreenHeader } from '@/components/PushedScreenHeader';
import { Screen } from '@/components/Screen';
import { BalanceHeader } from '@/features/points/components/BalanceHeader';
import { SearchSortControls } from '@/components/SearchSortControls';
import { HistorySkeleton } from '@/features/points/components/HistorySkeleton';
import { HistoryRowItem } from '@/features/points/components/HistoryRowItem';
import { usePointsHistory } from '@/features/points/hooks/usePointsHistory';
import { describeEmptyHistory, type HistoryRow } from '@/features/points/historyRows';
import { describeStillFailingNote } from '@/features/points/retryPhase';
import { TablePager } from '@/components/TablePager';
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
  // `dismissTo` goes back to Points when it is open underneath, instead of stacking another (otherwise it takes this screen's place).
  const getPoints = useCallback(() => router.dismissTo('/points'), []);
  const hasProblem = history.status === 'offline' || history.status === 'error';
  const listRef = useRef<FlashListRef<HistoryRow>>(null);
  // A new search, order or page starts at its first row, not where the old list was scrolled to.
  useEffect(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [history.rows]);

  return (
    <Screen>
      <PushedScreenHeader backLabel="Back" eyebrow="POINTS" title="History" />
      <BalanceHeader balanceUnits={balanceUnits} onGetPoints={getPoints} />
      <SearchSortControls
        sort={history.sort}
        searchText={history.searchText}
        searchPlaceholder="Search exams and names"
        countText={history.countText}
        sortMenuTitle="SORT BY DATE"
        onChangeSort={history.setSort}
        onChangeSearch={history.setSearchText}
      />
      <View style={styles.body}>
        {history.status === 'loading' && <HistorySkeleton />}
        {hasProblem && (
          <EmptyStateWithAction
            icon={history.status === 'offline' ? 'wifi' : 'error'}
            title={history.status === 'offline' ? "You're offline" : "Couldn't load your history"}
            subtitle={history.status === 'offline' ? 'Your points history lives on our server. Connect to the internet and try again.' : 'Something went wrong on our side. Try again in a moment.'}
            actionLabel="Try again"
            onAction={history.retry}
            isActionBusy={history.retryPhase === 'retrying'}
            note={describeStillFailingNote(history.status === 'offline' ? 'offline' : 'error', history.retryPhase)}
          />
        )}
        {history.isEmpty && (
          <Text style={styles.empty}>{history.isFiltered ? `Nothing matches “${history.searchTerm}”.` : describeEmptyHistory()}</Text>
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
      {history.status === 'ready' && !history.isEmpty && <TablePager paging={history.paging} onPrevious={history.goToPrevious} onNext={history.goToNext} style={styles.pager} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1 },
  list: { paddingHorizontal: space.gutter, paddingTop: 4 },
  fetching: { opacity: 0.55 },
  // Screen already adds Android's navigation-bar inset; this is the same gap every pinned footer leaves.
  pager: { paddingBottom: space.footerBottom },
  empty: { paddingVertical: 32, paddingHorizontal: space.gutter, textAlign: 'center', fontFamily: font.uiRegular, fontSize: 14, color: color.inkMuted },
});
