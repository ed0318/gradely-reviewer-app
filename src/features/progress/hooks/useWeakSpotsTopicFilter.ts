import { useCallback, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { formatFilterAnnouncement } from '../weakSpotsFilterText';
import { ALL_TOPICS, describeChoice, type TopicFilterOptions } from '../weakSpotsTopicFilter';
import { useWeakSpots, type WeakSpotsRead } from './useWeakSpots';

/** What the view needs: the read for the chosen topic, the choice, and the ways to change it. */
export type WeakSpotsTopicFilter = WeakSpotsRead & {
  choice: string;
  choose: (choice: string) => void;
  showAllTopics: () => void;
};

function announceChoice(options: TopicFilterOptions, choice: string): void {
  const { title, attemptCount } = describeChoice(options, choice);
  AccessibilityInfo.announceForAccessibility(formatFilterAnnouncement(attemptCount, title));
}

/**
 * The topic filter of Weak spots. The choice lives here, and so as long as the view does (the tab stays mounted,
 * a restart forgets it). A choice whose topic or attempts are gone falls back to All topics when a read finds
 * it so, and that is announced. A choice made by the student is announced at once, from the count in the index.
 */
export function useWeakSpotsTopicFilter(): WeakSpotsTopicFilter {
  const [choice, setChoice] = useState(ALL_TOPICS);
  const fallBackToAll = useCallback((fresh: TopicFilterOptions) => {
    setChoice(ALL_TOPICS);
    announceChoice(fresh, ALL_TOPICS);
  }, []);
  const weakSpots = useWeakSpots(choice, fallBackToAll);
  const { options } = weakSpots;

  const choose = useCallback(
    (next: string) => {
      setChoice(next);
      if (options !== null) announceChoice(options, next);
    },
    [options],
  );
  const showAllTopics = useCallback(() => choose(ALL_TOPICS), [choose]);

  return { ...weakSpots, choice, choose, showAllTopics };
}
