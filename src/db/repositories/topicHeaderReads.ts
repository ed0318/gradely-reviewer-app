import type { SQLiteDatabase } from 'expo-sqlite';
import type { TopicHeaderSummary } from './narrowReadRecords';

/**
 * The topic screen's header in one query: title, subject and general directions (the card and the edit sheet),
 * the template it came from (null for the person's own topic: the screen hides Delete for a template topic), and
 * how many exams came from the topic. Null for a topic that is gone.
 */
export async function getTopicHeader(database: SQLiteDatabase, topicId: string): Promise<TopicHeaderSummary | null> {
  const row = await database.getFirstAsync<{ id: string; title: string; subject_label: string | null; general_directions: string; template_id: string | null; exam_count: number }>(
    `SELECT t.id, t.title, t.subject_label, t.general_directions, t.template_id,
            (SELECT COUNT(*) FROM exams e WHERE e.topic_id = t.id) AS exam_count
       FROM topics t
      WHERE t.id = ?`,
    topicId,
  );
  if (!row) return null;
  return { id: row.id, title: row.title, subjectLabel: row.subject_label, generalDirections: row.general_directions, templateId: row.template_id, examCount: row.exam_count };
}
