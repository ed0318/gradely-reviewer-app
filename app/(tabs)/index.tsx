import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SeasonCorner } from '@/components/season/SeasonCorner';
import { useUpNext } from '@/features/account/hooks/useUpNext';
import { HomeSkeleton } from '@/features/exams/components/HomeSkeleton';
import { ContinueReviewingList } from '@/features/exams/components/ContinueReviewingList';
import { NewExamCard } from '@/features/exams/components/NewExamCard';
import { PendingChargesNote } from '@/features/exams/components/PendingChargesNote';
import { UpNextCard } from '@/features/exams/components/UpNextCard';
import { useContinueReviewing } from '@/features/exams/hooks/useContinueReviewing';
import { usePendingCharges } from '@/features/exams/hooks/usePendingCharges';
import { NewTopicCard } from '@/features/topics/components/NewTopicCard';
import { NewTopicDialog } from '@/features/topics/components/NewTopicDialog';
import { YourTopicsStrip } from '@/features/topics/components/YourTopicsStrip';
import { useTopicsList } from '@/features/topics/hooks/useTopicsList';
import { buildGreeting } from '@/lib/personName';
import { useSignedInSession } from '@/state/AccountProvider';
import { SEASON_ART } from '@/theme/seasonArt';
import { space } from '@/theme/theme';

/** How many topics the "Your topics" strip shows. */
const RECENT_TOPICS = 10;

/** How many exams "Continue reviewing" lists. The rest are on Progress. */
const REVIEWED_EXAMS = 5;

/** Home: gradely-app's header (date, points, picture), Up next, New exam and New topic, Continue reviewing, Your topics. */
export default function HomeScreen() {
  const { profile } = useSignedInSession();
  const upNext = useUpNext();
  const pending = usePendingCharges();
  const reviewing = useContinueReviewing(REVIEWED_EXAMS);
  const recentTopics = useTopicsList(RECENT_TOPICS);
  const [isNewTopicOpen, setIsNewTopicOpen] = useState(false);
  const openNewTopic = useCallback(() => setIsNewTopicOpen(true), []);
  const closeNewTopic = useCallback(() => setIsNewTopicOpen(false), []);
  const today = new Date();
  const isLoading = reviewing.status === 'loading' || recentTopics.status === 'loading';
  const eyebrow = today.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' }).toUpperCase();

  return (
    <Screen>
      <ScreenHeader eyebrow={eyebrow} title={`${buildGreeting(today).replace(',', '')}, ${profile.firstName}`} />
      {isLoading ? (
        <HomeSkeleton />
      ) : (
        <ScrollView contentContainerStyle={[styles.content, SEASON_ART && styles.contentBelowCorner]} showsVerticalScrollIndicator={false}>
          <PendingChargesNote pending={pending} style={styles.section} />
          {upNext && <UpNextCard upNext={upNext} style={styles.section} />}
          <View style={[styles.cards, styles.section]}>
            {/* gradely-app's Today always carries the corner; with no Up next card it hangs on the first row of cards. */}
            {!upNext && <SeasonCorner />}
            <NewExamCard />
            <NewTopicCard onPress={openNewTopic} />
          </View>
          <ContinueReviewingList reviewing={reviewing} />
          {recentTopics.items.length > 0 && <YourTopicsStrip topics={recentTopics.items} />}
        </ScrollView>
      )}
      <NewTopicDialog visible={isNewTopicOpen} onClose={closeNewTopic} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  cards: { flexDirection: 'row', gap: space.gap },
  section: { marginBottom: space.section },
  content: { paddingHorizontal: space.gutter, paddingTop: 8, paddingBottom: 32 },
  // The season's corner hangs 10pt above the Up next card (or the New exam and New topic cards), inside the scroll area, so it needs the room.
  contentBelowCorner: { paddingTop: 10 },
});
