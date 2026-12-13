import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { useIsLargeText } from '@/layout/useIsLargeText';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SeasonCorner } from '@/components/season/SeasonCorner';
import { useUpNext } from '@/features/account/hooks/useUpNext';
import { TourTarget } from '@/features/tour/TourTarget';
import { HomeSkeleton } from '@/features/exams/components/HomeSkeleton';
import { ContinueReviewingList } from '@/features/exams/components/ContinueReviewingList';
import { NewExamCard } from '@/features/exams/components/NewExamCard';
import { PendingChargesNote } from '@/features/exams/components/PendingChargesNote';
import { UpNextCard } from '@/features/exams/components/UpNextCard';
import { useContinueReviewing } from '@/features/exams/hooks/useContinueReviewing';
import { usePendingCharges } from '@/features/exams/hooks/usePendingCharges';
import { StudyGoalsHome } from '@/features/study/components/StudyGoalsHome';
import { useStudyToday } from '@/features/study/hooks/useStudyToday';
import { NewTopicCard } from '@/features/topics/components/NewTopicCard';
import { NewTopicDialog } from '@/features/topics/components/NewTopicDialog';
import { YourTopicsStrip } from '@/features/topics/components/YourTopicsStrip';
import { useTopicsList } from '@/features/topics/hooks/useTopicsList';
import { formatManilaDate } from '@/lib/formatManilaTime';
import { buildGreeting } from '@/lib/personName';
import { serverNow } from '@/lib/serverClock';
import { SEASON_ART } from '@/theme/seasonArt';
import { space } from '@/theme/theme';

/** How many topics the "Your topics" strip shows. "Show all" opens the Topics tab. */
const RECENT_TOPICS = 3;

/** How many exams "Continue reviewing" lists. "Show all" opens the rest. */
const REVIEWED_EXAMS = 3;

/** Home: gradely-app's header (date, points, picture; the greeting is the title), Up next, New exam and New topic, Continue reviewing, Your topics. */
export default function HomeScreen() {
  const upNext = useUpNext();
  const pending = usePendingCharges();
  const reviewing = useContinueReviewing(REVIEWED_EXAMS);
  const recentTopics = useTopicsList(RECENT_TOPICS);
  const study = useStudyToday();
  const isLargeText = useIsLargeText();
  const [isNewTopicOpen, setIsNewTopicOpen] = useState(false);
  const openNewTopic = useCallback(() => setIsNewTopicOpen(true), []);
  const closeNewTopic = useCallback(() => setIsNewTopicOpen(false), []);
  const today = new Date(serverNow());
  // The study read is waited for too, so the Study goals card never pops in and pushes the list down.
  // A fresh phone: no topics at all, so the first step is a topic and New topic leads.
  const hasNoTopics = recentTopics.status === 'ready' && recentTopics.items.length === 0;
  const isLoading = reviewing.status === 'loading' || recentTopics.status === 'loading' || study.status === 'loading';
  const eyebrow = formatManilaDate(today.getTime(), { weekday: 'long', month: 'short', day: 'numeric' }).toUpperCase();

  return (
    <Screen>
      <ScreenHeader eyebrow={eyebrow} title={buildGreeting(today)} />
      {isLoading ? (
        <HomeSkeleton />
      ) : (
        <ScrollView contentContainerStyle={[styles.content, SEASON_ART && styles.contentBelowCorner]} showsVerticalScrollIndicator={false}>
          <PendingChargesNote pending={pending} style={styles.section} />
          {upNext && <UpNextCard upNext={upNext} style={styles.section} />}
          <TourTarget id="home.start" style={styles.section}>
            <View style={[styles.cards, isLargeText && styles.cardsStacked]}>
              {/* gradely-app's Today always carries the corner; with no Up next card it hangs on the first row of cards. */}
              {!upNext && <SeasonCorner />}
              <NewExamCard hasNoTopics={hasNoTopics} />
              <NewTopicCard onPress={openNewTopic} isFirstStep={hasNoTopics} />
            </View>
          </TourTarget>
          <StudyGoalsHome study={study} style={styles.section} />
          <ContinueReviewingList reviewing={reviewing} />
          {recentTopics.status !== 'loading' && <YourTopicsStrip topics={recentTopics.items} status={recentTopics.status} retry={recentTopics.retry} />}
        </ScrollView>
      )}
      <NewTopicDialog visible={isNewTopicOpen} onClose={closeNewTopic} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  cards: { flexDirection: 'row', gap: space.gap },
  // At large text the two titles no longer fit side by side (134pt each on a small phone).
  cardsStacked: { flexDirection: 'column' },
  section: { marginBottom: space.section },
  content: { paddingHorizontal: space.gutter, paddingTop: 8, paddingBottom: 32 },
  // The season's corner hangs 10pt above the Up next card (or the New exam and New topic cards), inside the scroll area, so it needs the room.
  contentBelowCorner: { paddingTop: 10 },
});
