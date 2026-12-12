import type { SQLiteDatabase } from 'expo-sqlite';
import { QUESTION_TYPES, type QuestionType } from '../records';
import type { QuestionCountsWithTotal } from './narrowReadRecords';
import { buildLikePattern, type QuestionCounts } from './questionList';

const emptyCounts = (): QuestionCounts => Object.fromEntries(QUESTION_TYPES.map((type) => [type, 0])) as QuestionCounts;

/**
 * A topic's questions per type, both among those matching `search` and in the whole topic, in one grouped query
 * (in place of one count per section run twice under a search). The match is the one the question list uses:
 * the wording or an identification answer contains the text. An empty `search` matches every question.
 */
export async function countQuestionsByTypeWithTotal(database: SQLiteDatabase, topicId: string, search = ''): Promise<QuestionCountsWithTotal> {
  const isSearching = search.trim() !== '';
  const pattern = isSearching ? buildLikePattern(search) : '';
  const matchingColumn = isSearching
    ? "SUM(CASE WHEN q.question LIKE ? ESCAPE '\\' OR q.answer LIKE ? ESCAPE '\\' THEN 1 ELSE 0 END)"
    : 'COUNT(*)';
  const rows = await database.getAllAsync<{ type: QuestionType; whole: number; matching: number }>(
    `SELECT q.type, COUNT(*) AS whole, ${matchingColumn} AS matching
       FROM topic_questions q
      WHERE q.topic_id = ?
      GROUP BY q.type`,
    ...(isSearching ? [pattern, pattern] : []),
    topicId,
  );
  const matching = emptyCounts();
  const whole = emptyCounts();
  for (const row of rows) {
    matching[row.type] = row.matching;
    whole[row.type] = row.whole;
  }
  return { matching, whole };
}
