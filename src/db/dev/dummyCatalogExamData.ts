import type { Exam } from '../records';
import { buildFinishedExam, buildScheduledAttempt, createSeededRandom, type DummyExam, type ExamSpec } from './dummyExamData';
import { DUMMY_TOPIC_IDS, type DummyTopic } from './dummyTopicData';

/**
 * DEV ONLY. Exams on the catalog topics so Home and Progress are full: 30
 * finished exams with 1 to 9 attempts each, and two scheduled ones, so Up next
 * has something to offer. Built from the topics' own questions, like the
 * mockup's exams. Written by `useSeedDummyProgress.ts`.
 */

const FINISHED_EXAM_COUNT = 30;
/** Every sixth catalog topic gets an exam, so the exams spread over all the subjects. */
const TOPIC_STEP = 6;
const HOUR_MS = 3_600_000;
const NAME_SUFFIXES = ['', ' — drill', ' — mock exam', ' — quick check'];

/** `days` from `now` at a local time of day. */
function atTimeInDays(now: number, days: number, hour: number, minute: number): number {
  const day = new Date(now);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate() + days, hour, minute, 0, 0).getTime();
}

function buildFinishedSpec(index: number, topic: DummyTopic): ExamSpec {
  const random = createSeededRandom(index * 104729 + 17);
  const startAccuracy = 0.45 + random() * 0.25;
  return {
    id: `dev-seed-exam-${topic.id.replace('dev-seed-', '')}`,
    name: `${topic.title}${NAME_SUFFIXES[index % NAME_SUFFIXES.length]}`,
    topicId: topic.id,
    finishedAttempts: 1 + Math.floor(random() * 9),
    startAccuracy,
    endAccuracy: Math.min(0.98, startAccuracy + 0.05 + random() * 0.25),
    leaveLastEssaysUnmarked: index % 7 === 3,
  };
}

function buildScheduledExam(id: string, name: string, topic: DummyTopic, scheduledAt: number, now: number): DummyExam {
  const exam: Exam = { id, topicId: topic.id, name, itemCount: topic.questions.length, shuffleQuestions: true, shuffleChoices: true, createdAt: now - HOUR_MS };
  return { exam, attempts: [buildScheduledAttempt(exam, topic, scheduledAt)] };
}

export function buildCatalogDummyExams(topics: readonly DummyTopic[], now: number): DummyExam[] {
  const legacyIds = new Set(DUMMY_TOPIC_IDS);
  const catalog = topics.filter((topic) => !legacyIds.has(topic.id));
  const built: DummyExam[] = [];
  for (let index = 0; index < FINISHED_EXAM_COUNT; index += 1) {
    const topic = catalog[index * TOPIC_STEP + 1];
    // Staggered, so Continue reviewing shows exams of different topics, newest first.
    if (topic) built.push(buildFinishedExam(buildFinishedSpec(index, topic), topic, now - index * 4 * HOUR_MS));
  }
  const topicById = new Map(catalog.map((topic) => [topic.id, topic]));
  const tomorrowTopic = topicById.get('dev-seed-history-1');
  const laterTopic = topicById.get('dev-seed-nursing-2');
  if (tomorrowTopic) built.push(buildScheduledExam('dev-seed-exam-upnext-civil', 'Civil Service mock — evening', tomorrowTopic, atTimeInDays(now, 1, 18, 30), now));
  if (laterTopic) built.push(buildScheduledExam('dev-seed-exam-upnext-nle', 'NLE Pharmacology — weekend mock', laterTopic, atTimeInDays(now, 4, 8, 0), now));
  return built;
}
