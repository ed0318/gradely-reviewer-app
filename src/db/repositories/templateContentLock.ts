import type { SQLiteDatabase } from 'expo-sqlite';

/**
 * Template content is locked (Ed 18 Dec, D-C11): a question copied from a template cannot be edited or
 * deleted, and a topic imported from a template cannot be deleted. The person's own questions inside a
 * template topic stay fully editable. Only the level reset, the hand-over erase (also the account delete) and
 * a backup restore remove locked rows; those delete whole tables and never go through these checks.
 *
 * The write statements exclude locked rows in their own `WHERE`, so a locked row can never change; these
 * reads run only after such a statement changed nothing, to tell "locked" from "gone".
 */

export type LockedContentKind = 'topic' | 'question';

/** A write tried to change or remove template content. Nothing was written. */
export class TemplateContentLockedError extends Error {
  constructor(
    readonly kind: LockedContentKind,
    readonly id: string,
  ) {
    super(`This ${kind} comes from a template and cannot be ${kind === 'topic' ? 'deleted' : 'edited or deleted'}.`);
    this.name = 'TemplateContentLockedError';
  }
}

/** Throws when the question exists and came from a template. A question that is gone passes: the caller reports "gone". */
export async function throwIfQuestionLocked(database: SQLiteDatabase, questionId: string): Promise<void> {
  const row = await database.getFirstAsync<{ id: string }>('SELECT id FROM topic_questions WHERE id = ? AND template_item_id IS NOT NULL', questionId);
  if (row) throw new TemplateContentLockedError('question', questionId);
}

/** Throws when the topic exists and was imported from a template. A topic that is gone passes. */
export async function throwIfTopicLocked(database: SQLiteDatabase, topicId: string): Promise<void> {
  const row = await database.getFirstAsync<{ id: string }>('SELECT id FROM topics WHERE id = ? AND template_id IS NOT NULL', topicId);
  if (row) throw new TemplateContentLockedError('topic', topicId);
}
