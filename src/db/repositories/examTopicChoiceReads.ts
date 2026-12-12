import type { SQLiteDatabase } from 'expo-sqlite';

/**
 * The topic a new exam opens on when none was asked for: among the `recentWindow` most recently edited topics, the
 * newest one that has questions, else the newest of them. Null with no topics. One query returning only the id, in
 * place of a page of topics with their question counts.
 */
export async function findDefaultExamTopicId(database: SQLiteDatabase, recentWindow: number): Promise<string | null> {
  const row = await database.getFirstAsync<{ id: string }>(
    `SELECT w.id
       FROM (SELECT t.id, t.updated_at FROM topics t ORDER BY t.updated_at DESC, t.id LIMIT ?) w
      ORDER BY EXISTS (SELECT 1 FROM topic_questions q WHERE q.topic_id = w.id) DESC, w.updated_at DESC, w.id
      LIMIT 1`,
    recentWindow,
  );
  return row?.id ?? null;
}
