import type { SQLiteDatabase } from 'expo-sqlite';
import { buildQuestionContentKey } from '@/lib/questionContentKey';

/** The content key of every question the topic holds, in one query (questions and their choice texts, no query per question). */
export async function listQuestionContentKeysInTopic(database: SQLiteDatabase, topicId: string): Promise<string[]> {
  const rows = await database.getAllAsync<{ id: string; type: string; question: string; choice_text: string | null }>(
    `SELECT q.id, q.type, q.question, c.choice_text
       FROM topic_questions q
       LEFT JOIN topic_question_answer_multiple c ON c.topic_question_id = q.id
      WHERE q.topic_id = ?`,
    topicId,
  );
  const byQuestion = new Map<string, { type: string; question: string; choices: Array<{ choiceText: string }> }>();
  for (const row of rows) {
    const held = byQuestion.get(row.id) ?? { type: row.type, question: row.question, choices: [] };
    if (row.choice_text !== null) held.choices.push({ choiceText: row.choice_text });
    byQuestion.set(row.id, held);
  }
  return [...byQuestion.values()].map(buildQuestionContentKey);
}
