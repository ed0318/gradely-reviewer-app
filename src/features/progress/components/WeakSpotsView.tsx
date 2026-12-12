import React, { useEffect, useMemo } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { TourScrollContext, useScrollViewScroller } from '@/features/tour/TourScrollContext';
import { space } from '@/theme/theme';
import { useKeepFoldInView } from '../hooks/useKeepFoldInView';
import { useWeakSpotsFolds } from '../hooks/useWeakSpotsFolds';
import { useWeakSpotsTopicFilter } from '../hooks/useWeakSpotsTopicFilter';
import { formatScopeLine } from '../weakSpotsText';
import { describeChoice } from '../weakSpotsTopicFilter';
import { buildTopicComboOptions } from '../weakSpotsTopicSearch';
import { WeakSpotsBody } from './WeakSpotsBody';
import { WeakSpotsScopeRow } from './WeakSpotsScopeRow';

/**
 * Progress (Weak spots only). One scroll with the same two children in every state: the scope row with its TOPIC
 * field, then the body. The row never changes parent, so it is never remounted while a read comes and goes: an
 * open topic panel stays open and a screen reader keeps its place. The notices scroll too, at the largest text size.
 */
export function WeakSpotsView() {
  const filter = useWeakSpotsTopicFilter();
  const folds = useWeakSpotsFolds();
  const { scrollRef, onScroll, onFoldLayout, keepFoldInView } = useKeepFoldInView();
  const tourScroller = useScrollViewScroller(scrollRef);
  const { resetPages } = folds;
  const { options, choice } = filter;
  // Every page goes back to 1 when the choice changes; the open folds stay open.
  useEffect(() => {
    resetPages();
  }, [choice, resetPages]);

  const comboOptions = useMemo(() => (options === null ? null : buildTopicComboOptions(options)), [options]);
  const chosen = options === null ? null : describeChoice(options, choice);
  const topicTitle = chosen?.title ?? null;
  const scopeRow =
    options !== null && comboOptions !== null && chosen !== null && options.allCount > 0 ? (
      <WeakSpotsScopeRow
        scopeText={formatScopeLine(chosen.attemptCount, topicTitle)}
        options={comboOptions}
        value={choice}
        onChange={filter.choose}
      />
    ) : null;

  return (
    // The tour scrolls Most missed into view from here when it is below the fold.
    <TourScrollContext.Provider value={tourScroller}>
      <ScrollView
        ref={scrollRef}
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {scopeRow}
        <WeakSpotsBody
          filter={filter}
          topicTitle={topicTitle}
          hasScopeRow={scopeRow !== null}
          folds={folds}
          scroll={{ onFoldLayout, keepFoldInView }}
        />
      </ScrollView>
    </TourScrollContext.Provider>
  );
}

const styles = StyleSheet.create({
  // flexGrow lets a notice centre in the free height; it still scrolls when the text is large.
  content: { flexGrow: 1, paddingHorizontal: space.gutter, paddingTop: 8, paddingBottom: 32 },
});
