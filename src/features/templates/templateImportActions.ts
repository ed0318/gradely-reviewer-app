import { queueWrite } from '@/db/client';
import type { ImportResult } from '@/db/repositories/questionImport';
import { insertTemplateQuestions } from '@/db/repositories/templateQuestionImport';
import { logAction } from '@/devLog/actionLog';
import { announceTopicsChanged } from '@/features/topics/topicsChangeSignal';
import { createId } from '@/lib/ids';
import { serverNow } from '@/lib/serverClock';
import { toQuestionDraft } from './templateQuestions';
import type { TemplateItem } from './templateTypes';

export type { ImportResult };

/**
 * Copies the picked template questions into a topic: free, offline, all or none, in the order given (the catalogue's). The
 * topic is not created or marked. Tells the lists to re-read once the write has landed, as the Excel import does and
 * nothing more. `missing` when the topic was deleted meanwhile. Throws when the write fails, with nothing changed.
 */
export async function importTemplateQuestions(topicId: string, items: readonly TemplateItem[], now: number = serverNow()): Promise<ImportResult> {
  logAction('Templates › Import', { questions: items.length });
  const drafts = items.map((item) => toQuestionDraft(item, topicId, createId));
  const result = await queueWrite((database) => insertTemplateQuestions(database, topicId, drafts, now));
  if (result.status === 'imported') announceTopicsChanged();
  return result;
}
