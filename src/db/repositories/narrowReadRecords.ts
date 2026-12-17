import type { AttemptChoice, QuestionType, Topic } from '../records';
import type { QuestionCounts } from './questionList';

/**
 * The shapes the narrow screen reads return (Ed's OK, 12 Dec: docs/specs/reviewer-query-layer.md, Findings).
 * Kept apart from `records.ts` until the wiring task moves the callers over; each holds only what its screen draws.
 */

/** One Weak spots topic menu entry: a topic that still exists and has finished attempts. */
export type WeakSpotsTopicGroup = {
  topicId: string;
  title: string;
  attemptCount: number;
  /** Epoch ms of the topic's newest finished attempt; the menu's order. */
  newestFinishedAt: number;
};

/** The Weak spots menu: every finished attempt's count (deleted topics included) and one entry per live topic. */
export type WeakSpotsTopicMenu = { allCount: number; topics: WeakSpotsTopicGroup[] };

/** A finished attempt in the Weak spots window, with only the fields the view works from. */
export type WeakSpotsWindowAttempt = {
  id: string;
  examId: string;
  examName: string;
  /** Null once the topic is deleted, or when the exam has no topic. */
  topicId: string | null;
  /** The topic's title now. Null once the topic is deleted. */
  topicTitle: string | null;
  attemptNumber: number;
  finishedAt: number | null;
  score: number | null;
  totalPoints: number | null;
};

/**
 * One item of a window attempt that Weak spots judges: the question as copied into the attempt and what was
 * given. Pending essays (written, not yet marked) are left out, because they are neither right nor wrong.
 */
export type WeakSpotsJudgedItem = {
  attemptQuestionId: string;
  attemptId: string;
  type: QuestionType;
  question: string;
  answer: string | null;
  choices: AttemptChoice[] | null;
  /** Null when nothing was given (no answer row, or a flag only). */
  givenAnswer: string | null;
  isCorrect: boolean | null;
};

/** The topic screen's header: what the card and the edit sheet draw, and how many exams came from the topic. */
export type TopicHeaderSummary = Pick<Topic, 'id' | 'title' | 'subjectLabel' | 'generalDirections' | 'templateId'> & { examCount: number };

/** A topic's per-type counts among the questions matching a search, and in the whole topic, from one query. */
export type QuestionCountsWithTotal = { matching: QuestionCounts; whole: QuestionCounts };
