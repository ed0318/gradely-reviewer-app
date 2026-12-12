import { TYPE_LABEL } from '@/features/questions/questionRules';
import { describeTypeWord, type QuestionTypeFilter } from './questionTypeFilter';

/** What the question-type filter on the topic screen says. */
export const FILTER_MENU_TITLE = 'QUESTION TYPE';
export const FILTER_BUTTON_HINT = 'Opens the question types';
export const FILL_ERROR_FOOTER = "Could not read the rest of the questions";
export const FILL_RETRY_LABEL = 'Try again';
export const FILTER_EMPTY_ACTION = 'Show all types';
export const FILTER_EMPTY_BODY = 'This topic has none yet.';
export const FILTER_EMPTY_BODY_SEARCH = 'None of them match that search.';

const countWords = (count: number): string => `${count} ${count === 1 ? 'question' : 'questions'}`;

/** The menu name of a choice: "All", "Essay". */
export const describeFilterChoice = (filter: QuestionTypeFilter): string => (filter === 'all' ? 'All' : TYPE_LABEL[filter]);

/** The filter button's label: "Question type: Essay". */
export const describeFilterButton = (filter: QuestionTypeFilter): string => `Question type: ${describeFilterChoice(filter)}`;

/** A menu row read aloud: "Essay, 3 questions", "Essay, none". */
export const describeFilterOption = (label: string, count: number): string => (count === 0 ? `${label}, none` : `${label}, ${countWords(count)}`);

/** Said after the choice changes: "Showing essay questions, 3". */
export const describeFilterAnnouncement = (filter: QuestionTypeFilter, count: number): string =>
  filter === 'all' ? `Showing all questions, ${count}` : `Showing ${describeTypeWord(filter)} questions, ${count}`;

/** The fill spinner's words, and its label: "Loading essay questions". */
export const describeFillLoading = (type: Exclude<QuestionTypeFilter, 'all'>): string => `Loading ${describeTypeWord(type)} questions`;

/** The empty block's title: "No essay questions". */
export const describeFilterEmptyTitle = (type: Exclude<QuestionTypeFilter, 'all'>): string => `No ${describeTypeWord(type)} questions`;
