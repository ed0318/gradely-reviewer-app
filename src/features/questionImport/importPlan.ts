import type { TopicQuestion } from '@/db/records';
import { findTopicRoomLeft, MAX_TOPIC_QUESTIONS } from '@/lib/pointUnits';
import { pickNewQuestions } from '@/lib/questionContentKey';
import type { ParsedQuestions } from './questionSheet';
import { toTopicQuestions } from './toTopicQuestions';

/** What a topic holds now: the content key of each question, and how many questions there are (two alike count twice). */
export type HeldQuestions = { keys: ReadonlySet<string>; count: number };

/** What an import will really add: the file's questions less those the topic holds and repeats inside the file, then the first ones that fit. */
export type ImportPlan = {
  /** Skipped: already in the topic, or a repeat of an earlier row. */
  skippedCount: number;
  /** New questions in the file, before the room is counted. */
  newCount: number;
  /** What the Import button will add: the new ones, as many as the topic has room for. */
  landingCount: number;
  /** How many more questions the topic can take; null when the topic could not be read (the write still counts). */
  roomLeft: number | null;
};

/**
 * The preview's numbers, worked out as the write works them: rows become topic questions first, then are compared by content, then the first
 * that fit are kept. `held` null (the topic could not be read) skips nothing and assumes an empty topic here; the write still checks both.
 */
export function planExcelImport(parsed: ParsedQuestions, topicId: string, held: HeldQuestions | null): ImportPlan {
  let counter = 0;
  const questions: TopicQuestion[] = toTopicQuestions(parsed.questions, topicId, () => `preview-${(counter += 1)}`);
  const { fresh, skipped } = held === null ? { fresh: questions, skipped: 0 } : pickNewQuestions(questions, held.keys);
  const roomLeft = held === null ? null : findTopicRoomLeft(held.count);
  return { skippedCount: skipped, newCount: fresh.length, landingCount: Math.min(fresh.length, roomLeft ?? MAX_TOPIC_QUESTIONS), roomLeft };
}
