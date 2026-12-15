import type { QuestionType } from '@/db/records';
import { QUESTION_TYPES } from '@/db/records';
import type { WeakSpotsJudgedItem, WeakSpotsWindowAttempt } from '@/db/repositories/narrowReadRecords';
import { normalizeTypedAnswer } from '@/features/exams/checkAnswer';
import { calculatePercent } from '@/features/exams/formatExam';
import { judgeQuestion, type Verdict } from '@/features/exams/scoreAttempt';
import { buildRecentScores, type RecentScores } from './recentScores';

/**
 * Weak spots: what the newest finished attempts say about where a student loses
 * points. Pure: the screen's hook reads the attempts and these functions only
 * count. A pending essay (written, not yet marked) is neither right nor wrong,
 * so it never counts as a miss and never as a try.
 */

/** How many of the newest finished attempts Weak spots looks at. */
export const WEAK_SPOTS_WINDOW = 30;
/** The most-missed list stops here. */
export const MOST_MISSED_LIMIT = 10;
/** A topic's trend draws its last six scores, as the Exams chart does. */
export const TREND_POINT_COUNT = 6;

/** One finished attempt of the window with its judged items: each question as asked and what was given. */
export type AttemptContent = {
  /** Holds the topic's title now (null once the topic is deleted). */
  attempt: WeakSpotsWindowAttempt;
  items: WeakSpotsJudgedItem[];
};

export type TopicTrend = {
  topicId: string;
  title: string;
  /** The last up to six percents in the window, oldest first. The last one is `latestPercent`. */
  percents: number[];
  latestPercent: number;
  /** The percent of the oldest scored attempt in the window, not only of the last six. */
  firstPercent: number;
  /** How many scored attempts of this topic are in the window. */
  tryCount: number;
};

export type MissedTypeRow = {
  type: QuestionType;
  missed: number;
  /** Items that were right or wrong. A pending essay is not judged. */
  judged: number;
  /** Whole percent of the judged items that were missed. */
  missPercent: number;
};

export type MostMissedQuestion = {
  /** The same topic, type and normalized text. Stable across reads, so it keys a list row. */
  key: string;
  /** As it was written in the most recent attempt that held it. */
  questionText: string;
  type: QuestionType;
  /** Null once the topic is deleted. */
  topicTitle: string | null;
  /** The exam of the attempt in which the question was last missed. */
  examName: string;
  missedCount: number;
  seenCount: number;
  lastMissedAt: number;
  /** The newest attempt in which the question was missed, and how many items were missed in that whole attempt. */
  source: { attemptId: string; missedItemCount: number };
};

export type WeakSpots = {
  /** Attempts in the window. */
  attemptCount: number;
  /** Items missed across the window. Zero is the "Nothing missed" state. */
  missedItemCount: number;
  /** Items that were right or wrong. Zero means nothing has a score yet (every item is a pending essay). */
  judgedItemCount: number;
  /** Whole percent of the judged items that were missed; 0 when nothing is judged. */
  missPercent: number;
  topics: TopicTrend[];
  types: MissedTypeRow[];
  mostMissed: MostMissedQuestion[];
  /** The last finished exams as percents, for Recent scores. Worked out from the same attempts: no read of its own. */
  recentScores: RecentScores;
};

type JudgedItem = { item: WeakSpotsJudgedItem; verdict: Verdict };

function judgeAttempt(content: AttemptContent): JudgedItem[] {
  return content.items.map((item) => ({ item, verdict: judgeQuestion(item, { givenAnswer: item.givenAnswer, isCorrect: item.isCorrect }) }));
}

function finishedAtOf(content: AttemptContent): number {
  return content.attempt.finishedAt ?? 0;
}

/** Oldest first; the same moment falls back to the attempt number, then the id, so the order never wobbles. */
function orderOldestFirst(attempts: readonly AttemptContent[]): AttemptContent[] {
  return [...attempts].sort(
    (a, b) => finishedAtOf(a) - finishedAtOf(b) || a.attempt.attemptNumber - b.attempt.attemptNumber || a.attempt.id.localeCompare(b.attempt.id),
  );
}

/**
 * Per topic: its scores over the window, lowest latest percent first. An attempt
 * whose topic is deleted, or that had no points to score, is left out.
 */
export function buildTopicTrends(attempts: readonly AttemptContent[]): TopicTrend[] {
  const percentsByTopic = new Map<string, { title: string; percents: number[] }>();
  for (const content of orderOldestFirst(attempts)) {
    const { topicId, topicTitle, score, totalPoints } = content.attempt;
    if (topicId === null || topicTitle === null || totalPoints === null || totalPoints <= 0) continue;
    const entry = percentsByTopic.get(topicId) ?? { title: topicTitle, percents: [] };
    entry.title = topicTitle;
    entry.percents.push(calculatePercent(score ?? 0, totalPoints));
    percentsByTopic.set(topicId, entry);
  }
  const trends: TopicTrend[] = [];
  for (const [topicId, { title, percents }] of percentsByTopic) {
    trends.push({
      topicId,
      title,
      percents: percents.slice(-TREND_POINT_COUNT),
      latestPercent: percents[percents.length - 1],
      firstPercent: percents[0],
      tryCount: percents.length,
    });
  }
  return trends.sort((a, b) => a.latestPercent - b.latestPercent || a.title.localeCompare(b.title) || a.topicId.localeCompare(b.topicId));
}

/** The one rounding of every miss share: whole percent, 0 when nothing was judged. */
const calculateMissPercent = (missed: number, judged: number): number => (judged === 0 ? 0 : Math.floor((200 * missed + judged) / (2 * judged)));

/** Per question type that was judged in the window, the highest miss rate first. */
export function rankMissedTypes(attempts: readonly AttemptContent[]): MissedTypeRow[] {
  const tallies = new Map<QuestionType, { missed: number; judged: number }>();
  for (const content of attempts) {
    for (const { item, verdict } of judgeAttempt(content)) {
      if (verdict === 'pending') continue;
      const tally = tallies.get(item.type) ?? { missed: 0, judged: 0 };
      tally.judged += 1;
      if (verdict === 'wrong') tally.missed += 1;
      tallies.set(item.type, tally);
    }
  }
  const rows: MissedTypeRow[] = [...tallies].map(([type, { missed, judged }]) => ({ type, missed, judged, missPercent: calculateMissPercent(missed, judged) }));
  return rows.sort((a, b) => b.missed * a.judged - a.missed * b.judged || QUESTION_TYPES.indexOf(a.type) - QUESTION_TYPES.indexOf(b.type));
}

/**
 * "The same question" is the same topic, type and text with spaces trimmed and
 * collapsed and capitals ignored. A question whose topic is deleted has no topic
 * to match on, so it is matched within its own exam and never merged across exams.
 */
function buildQuestionKey(content: AttemptContent, item: WeakSpotsJudgedItem): string {
  const scope = content.attempt.topicId ?? `exam:${content.attempt.examId}`;
  return JSON.stringify([scope, item.type, normalizeTypedAnswer(item.question)]);
}

type QuestionTally = Omit<MostMissedQuestion, 'source'> & { lastMissedAttemptId: string };

/**
 * The questions missed most often, most-missed first. Ties go to the higher miss
 * rate, then to the more recent miss. Each carries the newest attempt in which
 * it was missed.
 */
export function rankMostMissedQuestions(attempts: readonly AttemptContent[], limit: number = MOST_MISSED_LIMIT): MostMissedQuestion[] {
  const tallies = new Map<string, QuestionTally>();
  const missedItemsByAttempt = new Map<string, number>();
  for (const content of orderOldestFirst(attempts)) {
    const judged = judgeAttempt(content);
    missedItemsByAttempt.set(content.attempt.id, judged.filter((item) => item.verdict === 'wrong').length);
    for (const { item, verdict } of judged) {
      if (verdict === 'pending') continue;
      const key = buildQuestionKey(content, item);
      const tally = tallies.get(key) ?? {
        key,
        questionText: item.question,
        type: item.type,
        topicTitle: content.attempt.topicTitle,
        examName: content.attempt.examName,
        missedCount: 0,
        seenCount: 0,
        lastMissedAt: 0,
        lastMissedAttemptId: '',
      };
      tally.seenCount += 1;
      tally.questionText = item.question;
      tally.topicTitle = content.attempt.topicTitle;
      if (verdict === 'wrong') {
        tally.missedCount += 1;
        tally.lastMissedAt = finishedAtOf(content);
        tally.lastMissedAttemptId = content.attempt.id;
        tally.examName = content.attempt.examName;
      }
      tallies.set(key, tally);
    }
  }

  return [...tallies.values()]
    .filter((tally) => tally.missedCount > 0)
    .sort(
      (a, b) =>
        b.missedCount - a.missedCount ||
        b.missedCount * a.seenCount - a.missedCount * b.seenCount ||
        b.lastMissedAt - a.lastMissedAt ||
        a.key.localeCompare(b.key),
    )
    .slice(0, limit)
    .map(({ lastMissedAttemptId, ...tally }) => {
      return { ...tally, source: { attemptId: lastMissedAttemptId, missedItemCount: missedItemsByAttempt.get(lastMissedAttemptId) ?? 0 } };
    });
}

/** Everything the Weak spots view shows, from the attempts in the window. */
export function buildWeakSpots(attempts: readonly AttemptContent[]): WeakSpots {
  const types = rankMissedTypes(attempts);
  const missedItemCount = types.reduce((total, row) => total + row.missed, 0);
  const judgedItemCount = types.reduce((total, row) => total + row.judged, 0);
  return {
    attemptCount: attempts.length,
    missedItemCount,
    judgedItemCount,
    missPercent: calculateMissPercent(missedItemCount, judgedItemCount),
    topics: buildTopicTrends(attempts),
    types,
    mostMissed: rankMostMissedQuestions(attempts, MOST_MISSED_LIMIT),
    recentScores: buildRecentScores(attempts.map((content) => content.attempt)),
  };
}
