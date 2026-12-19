import { openDatabase, queueWrite } from '@/db/client';
import { findImportedTemplateTopic, importTemplateItems, listImportedTemplateIds, type ImportedTemplateTopic, type TemplateImportResult } from '@/db/repositories/templateImport';
import { createId } from '@/lib/ids';
import { invalidateQueriesExcept, updateQueryData } from '@/lib/query/queryInvalidation';
import type { QueryKey } from '@/lib/query/queryKeys';
import { QUERY_ROOTS } from '@/lib/query/queryRoots';
import { serverNow } from '@/lib/serverClock';
import { logAction } from '@/devLog/actionLog';
import { topicAddedToFeed, type TopicsFeed } from '@/features/topics/cache';
import { KEPT_BY_TOPIC_SAVE, TOPICS_LIST_PREFIX } from '@/features/topics/queries';
import { announceTopicsChanged, TOPICS_SIGNAL_ROOTS } from '@/features/topics/topicsChangeSignal';
import type { TopicListItem } from '@/db/records';
import { findTemplate } from './templateCatalog';
import { selectItemsById, toQuestionDraft } from './templateQuestions';

/** Where the topic made from a template, and the items already in it, are held for the checklist. */
export const templateImportedKey = (templateId: string) => [QUERY_ROOTS.topics, 'templateImported', { templateId }] as const satisfies QueryKey;

/** Where the topic templates of one subject that are already on this phone are held, for the "Added" marks. Under the topics root, so an import marks it stale. */
export const subjectImportedKey = (subjectKey: string) => [QUERY_ROOTS.topics, 'templateSubjectImported', { subjectKey }] as const satisfies QueryKey;

/** The ids among these topic templates that have a topic on this phone. */
export async function readImportedTemplateIds(templateIds: readonly string[]): Promise<string[]> {
  return listImportedTemplateIds(await openDatabase(), templateIds);
}

/** The template's topic on this phone and the items in it; null before the first import. */
export async function readImportedTemplate(templateId: string): Promise<ImportedTemplateTopic | null> {
  return findImportedTemplateTopic(await openDatabase(), templateId);
}

/** The template's id is not one this app has (a template a later update removed). */
export class UnknownTemplateError extends Error {
  constructor(readonly templateId: string) {
    super(`The template ${templateId} is not in this app.`);
    this.name = 'UnknownTemplateError';
  }
}

/**
 * Imports the ticked questions of a template: free, offline, one transaction. The first import makes the topic (named
 * for the template, its subject as the subject); a later one adds only what the topic does not hold yet, to the same
 * topic. Throws `UnknownTemplateError` for an id the app lacks and `EmptyTemplateImportError` (from the repository)
 * when nothing was ticked, or when every ticked id is not in the template.
 */
export async function importTemplate(templateId: string, itemIds: ReadonlySet<string>, now: number = serverNow()): Promise<TemplateImportResult> {
  const template = findTemplate(templateId);
  if (!template) throw new UnknownTemplateError(templateId);
  logAction('Template › Import', { ticked: itemIds.size });
  const newTopicId = createId();
  const drafts = selectItemsById(template, itemIds).map((item) => toQuestionDraft(item, newTopicId, createId));
  const result = await queueWrite((database) =>
    importTemplateItems(database, templateId, { id: newTopicId, title: template.title, subjectLabel: template.subject, generalDirections: '' }, drafts, now),
  );
  if (result.isNewTopic) {
    // As a topic the person made: it goes to the top of the lists held, and what else it touches is marked stale.
    const added: TopicListItem = { id: result.topicId, title: template.title, subjectLabel: template.subject, updatedAt: now, questionCount: result.added };
    updateQueryData<TopicsFeed>(TOPICS_LIST_PREFIX, topicAddedToFeed(added));
    invalidateQueriesExcept(KEPT_BY_TOPIC_SAVE, TOPICS_SIGNAL_ROOTS);
  } else {
    // A top-up changes a topic the lists already hold (its count and place), so they read again.
    announceTopicsChanged();
  }
  return result;
}
