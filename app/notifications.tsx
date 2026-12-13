import React from 'react';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { SearchField } from '@/components/SearchField';
import { NoticeList } from '@/features/notices/components/NoticeList';
import { NotificationsHeader } from '@/features/notices/components/NotificationsHeader';
import { describeNoMatchTitle, NOTIFICATIONS_SCREEN } from '@/features/notices/noticeWords';
import { useNotificationsScreen } from '@/features/notices/useNotificationsScreen';

/**
 * Everything that has rung on this phone in the last 30 days, newest first, by day, plus points updates found in
 * history. Opened from the bell in every tab's header and from Settings. SQLite only, so it works offline.
 * Opening it clears the bell's count; each notification keeps its dot until tapped; Clear all keeps what is still to come.
 */
export default function NotificationsScreen() {
  const screen = useNotificationsScreen();
  const words = NOTIFICATIONS_SCREEN;
  return (
    <Screen>
      <NotificationsHeader isClearDisabled={screen.isNothingAtAll || screen.isLoading} onClear={screen.confirmClearAll} />
      {!screen.isNothingAtAll && <SearchField value={screen.query} onChangeText={screen.setQuery} placeholder={words.searchPlaceholder} />}
      {screen.isNothingAtAll ? (
        <EmptyState icon="bell" title={words.emptyTitle} subtitle={words.emptySubtitle} />
      ) : screen.isEmpty ? (
        <EmptyState icon="search" title={describeNoMatchTitle(screen.search)} subtitle={words.noMatchSubtitle} />
      ) : (
        <NoticeList items={screen.items} search={screen.search} onOpen={screen.open} />
      )}
    </Screen>
  );
}
