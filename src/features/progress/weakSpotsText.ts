import type { QuestionType } from '@/db/records';
import { formatPointsWithUnit } from '@/lib/pointUnits';
import type { MostMissedGroup } from './mostMissedGroups';
import { formatAttemptDate } from './progressFormat';
import { WEAK_SPOTS_WINDOW, type MissedTypeRow, type MostMissedQuestion, type TopicTrend } from './weakSpots';

/** The words of Weak spots, from docs/specs/reviewer-study-tools-copy.md sections 3 and 3a. Pure, so they are tested. */

const attemptsPhrase = (count: number) => `${count} ${count === 1 ? 'attempt' : 'attempts'}`;

/**
 * The first line of Weak spots: what the numbers cover, from all your exams or from one topic. It says
 * "last 30" once there are that many attempts, else the count.
 */
export function formatScopeLine(attemptCount: number, topicTitle: string | null = null): string {
  const source = topicTitle === null ? 'all your exams' : topicTitle;
  const covered = attemptCount >= WEAK_SPOTS_WINDOW ? `last ${WEAK_SPOTS_WINDOW} attempts` : attemptsPhrase(attemptCount);
  return `From ${source} · ${covered}`;
}

/** "Nothing missed" body. A topic names itself last: "... your last 30 attempts in Geometry." */
export function formatCleanBody(attemptCount: number, topicTitle: string | null = null): string {
  const where = topicTitle === null ? '' : ` in ${topicTitle}`;
  const covered = attemptCount === 1 ? 'only attempt' : attemptCount >= WEAK_SPOTS_WINDOW ? `last ${WEAK_SPOTS_WINDOW} attempts` : attemptsPhrase(attemptCount);
  return `You have not missed a question in your ${covered}${where}.`;
}

/** The trend line on a topic row and how a screen reader says it. */
export function describeTrend(trend: Pick<TopicTrend, 'tryCount' | 'latestPercent' | 'firstPercent'>): { line: string; spoken: string } {
  if (trend.tryCount <= 1) return { line: 'Only one try so far', spoken: 'only one try so far' };
  if (trend.latestPercent < trend.firstPercent) return { line: `Down from ${trend.firstPercent}%`, spoken: `down from ${trend.firstPercent} percent` };
  if (trend.latestPercent > trend.firstPercent) return { line: `Up from ${trend.firstPercent}%`, spoken: `up from ${trend.firstPercent} percent` };
  return { line: 'Same as the first try', spoken: 'same as the first try' };
}

export function describeTopicRow(trend: TopicTrend): string {
  return `${trend.title}, latest ${trend.latestPercent} percent, ${describeTrend(trend).spoken}. Opens the topic.`;
}

const TYPE_NAMES: Record<QuestionType, string> = {
  multiple: 'Multiple choice',
  truefalse: 'True or false',
  identification: 'Identification',
  essay: 'Essay',
};

export function formatTypeName(type: QuestionType): string {
  return TYPE_NAMES[type];
}

export function formatTypeCount(row: Pick<MissedTypeRow, 'missed' | 'judged'>): string {
  return `${row.missed} of ${row.judged} missed`;
}

export function describeTypeRow(row: MissedTypeRow): string {
  return `${formatTypeName(row.type)}, ${row.missPercent} percent missed, ${row.missed} of ${row.judged}`;
}

/** The same words as the missed button on Results, without its "only". */
export function formatRetakeLabel(question: Pick<MostMissedQuestion, 'retake'>): string {
  return `Retake the ${question.retake.itemCount} I missed`;
}

export function formatRetakePrice(question: Pick<MostMissedQuestion, 'retake'>): string {
  return formatPointsWithUnit(question.retake.costUnits);
}

/** "Retake the 5 I missed in Quiz 2, 1.25 points". */
export function describeRetake(question: Pick<MostMissedQuestion, 'retake' | 'examName'>): string {
  return `${formatRetakeLabel(question)} in ${question.examName}, ${formatRetakePrice(question)}`;
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** The one line a folded section shows under its title. Short: the fold clips it to one line. */
export function formatTopicsPreview(topicCount: number): string {
  return `${plural(topicCount, 'topic', 'topics')}, weakest first`;
}

export function formatTypesPreview(typeCount: number): string {
  return `${plural(typeCount, 'type', 'types')}, most missed first`;
}

export function formatMissedPreview(questionCount: number, examCount: number): string {
  return `${plural(questionCount, 'question', 'questions')} in ${plural(examCount, 'exam', 'exams')}`;
}

/** How a screen reader says the summary's weakest topic. */
export function describeSummaryTopic(trend: Pick<TopicTrend, 'title' | 'latestPercent'>): string {
  return `Weakest topic: ${trend.title}, latest ${trend.latestPercent} percent`;
}

export function describeSummaryType(row: MissedTypeRow): string {
  return `Question type missed most: ${formatTypeName(row.type)}, ${row.missPercent} percent missed, ${row.missed} of ${row.judged}`;
}

/** The caption under the summary's retake button. */
export function formatSummaryFrom(group: Pick<MostMissedGroup, 'examName' | 'finishedAt'>, now: number): string {
  return `From ${group.examName}, taken ${formatAttemptDate(group.finishedAt, now)}. It has the question you miss most.`;
}

export const MOST_MISSED_INTRO = 'A retake brings back every question you missed in that exam, not only the ones listed.';

/** How a screen reader says an exam group's header, which opens the exam. */
export const describeGroupOpen = (examName: string): string => `${examName}. Opens the exam.`;

/** "Algebra basics · taken Dec 5", or "Taken Dec 5" once the topic is deleted. */
export function formatGroupMeta(group: Pick<MostMissedGroup, 'topicTitle' | 'finishedAt'>, now: number): string {
  const date = formatAttemptDate(group.finishedAt, now);
  return group.topicTitle === null ? `Taken ${date}` : `${group.topicTitle} · taken ${date}`;
}

const describeMissedTimes = (question: Pick<MostMissedQuestion, 'missedCount' | 'seenCount'>) =>
  `Missed ${question.missedCount} of ${question.seenCount} ${question.seenCount === 1 ? 'time' : 'times'}`;

/** "Missed 3 of 4 times · Multiple choice", "Missed 1 of 1 time · Essay". */
export function formatRowMeta(question: Pick<MostMissedQuestion, 'missedCount' | 'seenCount' | 'type'>): string {
  return `${describeMissedTimes(question)} · ${formatTypeName(question.type)}`;
}

export function describeMissedRow(question: Pick<MostMissedQuestion, 'questionText' | 'missedCount' | 'seenCount' | 'type'>): string {
  return `${question.questionText}. ${describeMissedTimes(question)}. ${formatTypeName(question.type)}.`;
}
