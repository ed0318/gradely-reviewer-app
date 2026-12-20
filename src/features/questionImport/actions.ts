import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { SQLiteDatabase } from 'expo-sqlite';
import { openDatabase, queueWrite } from '@/db/client';
import type { TopicQuestion } from '@/db/records';
import { insertImportedQuestions, type ImportResult } from '@/db/repositories/questionImport';
import { listQuestionContentKeysInTopic } from '@/db/repositories/questionContents';
import { listQuestionsByTopic } from '@/db/repositories/questions';
import { getTopic, listSectionDirections } from '@/db/repositories/topics';
import { announceTopicsChanged } from '@/features/topics/topicsChangeSignal';
import { createId } from '@/lib/ids';
import type { HeldQuestions } from './importPlan';
import { buildTemplateWorkbook, type ParsedQuestions } from './questionSheet';
import { buildExportFileName, buildTopicWorkbook } from './questionSheetWriter';
import { prepareTopicExportFolder } from './topicExportFolder';
import { toTopicQuestions } from './toTopicQuestions';
import { logAction } from '@/devLog/actionLog';
import { serverNow } from '@/lib/serverClock';

export type { ImportResult };

const TEMPLATE_FILE_NAME = 'Gradely Reviewer questions template.xlsx';
const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const XLSX_UTI = 'org.openxmlformats.spreadsheetml.sheet';
const EXPORT_PAGE_SIZE = 500;

/**
 * Adds what a sheet held to a topic: free, offline, all or none, skipping questions the topic already holds. Tells the lists to
 * re-read once it has landed. A topic holds at most `MAX_TOPIC_QUESTIONS`: `full` when it has no room left. `missing` when the topic was deleted meanwhile.
 */
export async function importQuestionsIntoTopic(topicId: string, parsed: ParsedQuestions, now: number = serverNow()): Promise<ImportResult> {
  logAction('Questions › Import', { questions: parsed.questions.length });
  // Every row becomes a question first; the write skips what the topic holds or the file repeats, then takes the first ones that fit.
  const questions = toTopicQuestions(parsed.questions, topicId, createId);
  const result = await queueWrite((database) => insertImportedQuestions(database, topicId, questions, parsed.directions, createId, now));
  if (result.status === 'imported') announceTopicsChanged();
  return result;
}

/** What the topic already holds (content keys and how many questions), for the preview. Null when it cannot be read: the preview then shows no skipped line and no room line, and the write still checks both. */
export async function readHeldQuestions(topicId: string): Promise<HeldQuestions | null> {
  try {
    const keys = await listQuestionContentKeysInTopic(await openDatabase(), topicId);
    return { keys: new Set(keys), count: keys.length };
  } catch (error) {
    console.warn('[reviewer] topic questions not read for the import preview', error);
    return null;
  }
}

/** Writes the template to the cache and opens the share sheet. Throws when the file cannot be written. */
export async function shareQuestionTemplate(): Promise<'shared' | 'unavailable'> {
  logAction('Questions › Share template');
  if (!(await Sharing.isAvailableAsync())) return 'unavailable';
  const file = new File(Paths.cache, TEMPLATE_FILE_NAME);
  if (file.exists) file.delete();
  file.create();
  file.write(buildTemplateWorkbook());
  await Sharing.shareAsync(file.uri, { mimeType: XLSX_MIME, UTI: XLSX_UTI, dialogTitle: 'Questions template' });
  return 'shared';
}

/** Every question of a topic, in the order the topic shows them, read a page at a time. */
async function listAllQuestions(database: SQLiteDatabase, topicId: string): Promise<TopicQuestion[]> {
  const questions: TopicQuestion[] = [];
  for (;;) {
    const page = await listQuestionsByTopic(database, topicId, { limit: EXPORT_PAGE_SIZE, offset: questions.length });
    questions.push(...page);
    if (page.length < EXPORT_PAGE_SIZE) return questions;
  }
}

/**
 * Writes the topic's questions to the export folder in the cache as an .xlsx and opens the share sheet.
 * Works offline and costs nothing. Throws when the file cannot be made, so the
 * caller can say so. `empty` and `missing` when there is nothing to share.
 */
export async function shareTopicQuestions(topicId: string): Promise<'shared' | 'unavailable' | 'empty' | 'missing'> {
  logAction('Questions › Export');
  if (!(await Sharing.isAvailableAsync())) return 'unavailable';
  const database = await openDatabase();
  const topic = await getTopic(database, topicId);
  if (!topic) return 'missing';
  const questions = await listAllQuestions(database, topicId);
  if (questions.length === 0) return 'empty';
  const directions = await listSectionDirections(database, topicId);

  // The file stays after sharing: the receiving app may still be reading it. The next export and the
  // next app start clear the folder.
  const file = new File(prepareTopicExportFolder(), buildExportFileName(topic.title));
  file.create();
  file.write(buildTopicWorkbook({ questions, directions }));
  await Sharing.shareAsync(file.uri, { mimeType: XLSX_MIME, UTI: XLSX_UTI, dialogTitle: topic.title });
  return 'shared';
}
