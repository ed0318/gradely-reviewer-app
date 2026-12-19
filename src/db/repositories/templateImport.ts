import type { SQLiteDatabase } from 'expo-sqlite';
import type { Topic, TopicQuestion } from '../records';
import { appendQuestionsBySection } from './questionImport';
import { touchTopic } from './topics';

/**
 * Copying a bundled template into the person's topics (D-C8). One topic per template: a second import tops up
 * the first, so nothing locked is ever duplicated. The copies are locked (see `templateContentLock.ts`).
 */

/** The topic a first import makes. Ignored when the template's topic already exists. */
export type TemplateTopicDraft = Pick<Topic, 'id' | 'title' | 'subjectLabel' | 'generalDirections'>;

/** A ticked template item ready to store: a question with fresh ids, and the template item it copies. */
export type TemplateQuestionDraft = TopicQuestion & { templateItemId: string };

/** `added`: how many items were new to the topic; `isNewTopic`: this import made the topic. */
export type TemplateImportResult = { topicId: string; added: number; isNewTopic: boolean };

/** What a template has already put on this phone: its topic and the items in it. */
export type ImportedTemplateTopic = { topicId: string; templateItemIds: string[] };

/** Nothing was ticked: the checklist disables Import, so reaching here is a caller's mistake. */
export class EmptyTemplateImportError extends Error {
  constructor(readonly templateId: string) {
    super(`No template items were given to import from ${templateId}.`);
    this.name = 'EmptyTemplateImportError';
  }
}

async function findTemplateTopicId(database: SQLiteDatabase, templateId: string): Promise<string | null> {
  const row = await database.getFirstAsync<{ id: string }>('SELECT id FROM topics WHERE template_id = ?', templateId);
  return row?.id ?? null;
}

async function listTemplateItemIdsInTopic(database: SQLiteDatabase, topicId: string): Promise<string[]> {
  const rows = await database.getAllAsync<{ template_item_id: string }>(
    'SELECT template_item_id FROM topic_questions WHERE topic_id = ? AND template_item_id IS NOT NULL',
    topicId,
  );
  return rows.map((row) => row.template_item_id);
}

/** The template's topic on this phone and the items it holds, for "Already in your topic"; null before the first import. */
export async function findImportedTemplateTopic(database: SQLiteDatabase, templateId: string): Promise<ImportedTemplateTopic | null> {
  const topicId = await findTemplateTopicId(database, templateId);
  if (!topicId) return null;
  return { topicId, templateItemIds: await listTemplateItemIdsInTopic(database, topicId) };
}

/** Which of these templates already have a topic on this phone: one read for a whole subject's "Added" marks. */
export async function listImportedTemplateIds(database: SQLiteDatabase, templateIds: readonly string[]): Promise<string[]> {
  if (templateIds.length === 0) return [];
  const placeholders = templateIds.map(() => '?').join(', ');
  const rows = await database.getAllAsync<{ template_id: string }>(`SELECT template_id FROM topics WHERE template_id IN (${placeholders})`, ...templateIds);
  return rows.map((row) => row.template_id);
}

/** The drafts not yet in the topic, each item once, in the order given. */
function selectNewItems(questions: readonly TemplateQuestionDraft[], alreadyIn: ReadonlySet<string>): TemplateQuestionDraft[] {
  const seen = new Set(alreadyIn);
  const fresh: TemplateQuestionDraft[] = [];
  for (const question of questions) {
    if (seen.has(question.templateItemId)) continue;
    seen.add(question.templateItemId);
    fresh.push(question);
  }
  return fresh;
}

/**
 * Imports only the ticked items, in one transaction (all or none). The first import makes the topic with
 * `template_id` and `topic.id`; a later one adds to that topic only the items it does not hold yet. Each new
 * question goes to the end of its section and keeps its `templateItemId`. The topic is touched only when
 * something was added. Throws `EmptyTemplateImportError` for an empty list.
 */
export async function importTemplateItems(
  database: SQLiteDatabase,
  templateId: string,
  topic: TemplateTopicDraft,
  questions: readonly TemplateQuestionDraft[],
  now: number,
): Promise<TemplateImportResult> {
  if (questions.length === 0) throw new EmptyTemplateImportError(templateId);
  let result: TemplateImportResult = { topicId: topic.id, added: 0, isNewTopic: false };
  await database.withTransactionAsync(async () => {
    const existingTopicId = await findTemplateTopicId(database, templateId);
    const topicId = existingTopicId ?? topic.id;
    if (!existingTopicId) {
      await database.runAsync(
        `INSERT INTO topics (id, title, subject_label, general_directions, source, source_ref, created_at, updated_at, template_id)
         VALUES (?, ?, ?, ?, 'own', NULL, ?, ?, ?)`,
        topic.id,
        topic.title,
        topic.subjectLabel,
        topic.generalDirections,
        now,
        now,
        templateId,
      );
    }

    const alreadyIn = existingTopicId ? new Set(await listTemplateItemIdsInTopic(database, topicId)) : new Set<string>();
    const fresh = selectNewItems(questions, alreadyIn);
    if (fresh.length > 0) {
      await appendQuestionsBySection(database, topicId, fresh, (question) => question.templateItemId);
      await touchTopic(database, topicId, now);
    }
    result = { topicId, added: fresh.length, isNewTopic: !existingTopicId };
  });
  return result;
}
