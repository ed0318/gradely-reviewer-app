import type { SQLiteDatabase } from 'expo-sqlite';

/** Reads about the template a topic came from, for New exam (Phase C): a template exam is repriced against the topic's own count. */

/** The bundled template the topic was imported from; null for the person's own topic, and for a topic that is gone. */
export async function findTopicTemplateId(database: SQLiteDatabase, topicId: string): Promise<string | null> {
  const row = await database.getFirstAsync<{ template_id: string | null }>('SELECT template_id FROM topics WHERE id = ?', topicId);
  return row?.template_id ?? null;
}
