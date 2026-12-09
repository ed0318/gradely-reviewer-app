import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FilterMenuButton, type FilterMenuOption } from '@/components/FilterMenuButton';
import { SearchField } from '@/components/SearchField';
import { color, font, space } from '@/theme/theme';
import type { QuestionTypeFilter } from '../questionTypeFilter';
import { FILTER_BUTTON_HINT, FILTER_MENU_TITLE, describeFilterButton } from '../topicFilterMessages';

type Props = {
  questionCount: number;
  filter: QuestionTypeFilter;
  options: ReadonlyArray<FilterMenuOption<QuestionTypeFilter>>;
  /** "6 of 40 questions · essay", or null when nothing narrows the list. */
  countText: string | null;
  isFilterDisabled: boolean;
  onChangeSearch: (search: string) => void;
  onChangeFilter: (filter: QuestionTypeFilter) => void;
};

/**
 * The search over a topic's questions with the type filter beside it, and under them how many show.
 * It keeps the typed text itself and reports it, so typing re-draws only this row, not the list around it.
 */
export function TopicQuestionControls({ questionCount, filter, options, countText, isFilterDisabled, onChangeSearch, onChangeFilter }: Props) {
  const [text, setText] = useState('');
  return (
    <View>
      <View style={styles.row}>
        <SearchField
          value={text}
          onChangeText={(next) => {
            setText(next);
            onChangeSearch(next);
          }}
          placeholder={questionCount > 0 ? `Search ${questionCount} ${questionCount === 1 ? 'question' : 'questions'}` : 'Search questions'}
          style={styles.search}
        />
        <FilterMenuButton
          value={filter}
          options={options}
          menuTitle={FILTER_MENU_TITLE}
          buttonLabel={describeFilterButton(filter)}
          buttonHint={FILTER_BUTTON_HINT}
          isActive={filter !== 'all'}
          isDisabled={isFilterDisabled}
          onChange={onChangeFilter}
        />
      </View>
      {countText !== null && (
        <Text style={styles.count} accessibilityLiveRegion="polite">
          {countText}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: space.gutter, marginBottom: 12 },
  search: { flex: 1, marginHorizontal: 0, marginBottom: 0 },
  count: { fontFamily: font.mono, fontSize: 11, color: color.inkMuted, paddingHorizontal: space.gutter, marginBottom: 6 },
});
