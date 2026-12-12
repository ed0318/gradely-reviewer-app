import { vi } from 'vitest';
import type { SQLiteDatabase } from 'expo-sqlite';
import type { AttemptQuestion } from '@/db/records';
import { saveAttemptAnswer, insertAttemptWithQuestions } from '@/db/repositories/attempts';
import { insertExamWithFirstAttempt } from '@/db/repositories/exams';
import { insertQuestion } from '@/db/repositories/questions';
import { insertTopic } from '@/db/repositories/topics';
import { buildAttempt, buildAttemptQuestions, buildExam, buildOneOfEachType, buildTopic } from '@/db/testing/fixtures';
import { useUpNext } from '@/features/account/hooks/useUpNext';
import { useBackupSetting } from '@/features/backup/hooks/useBackupSetting';
import * as backupQueries from '@/features/backup/queries';
import { useExamDetail } from '@/features/examDetail/hooks/useExamDetail';
import * as examDetailQueries from '@/features/examDetail/queries';
import * as attemptQueries from '@/features/exams/attemptQueries';
import { useAttemptToTake } from '@/features/exams/hooks/useAttemptToTake';
import { useContinueReviewing } from '@/features/exams/hooks/useContinueReviewing';
import { useExamPages } from '@/features/exams/hooks/useExamPages';
import { useExamTopic } from '@/features/exams/hooks/useExamTopic';
import { useLastTakenDates } from '@/features/exams/hooks/useLastTakenDates';
import { usePendingCharges } from '@/features/exams/hooks/usePendingCharges';
import { useResults } from '@/features/exams/hooks/useResults';
import * as examsQueries from '@/features/exams/queries';
import * as deckQueries from '@/features/flashcards/deckQueries';
import { useFlashcardData } from '@/features/flashcards/hooks/useFlashcardData';
import { useLowPointsAlert } from '@/features/points/hooks/useLowPointsAlert';
import * as lowPointsQueries from '@/features/points/lowPointsQueries';
import { useWeakSpots } from '@/features/progress/hooks/useWeakSpots';
import * as progressQueries from '@/features/progress/queries';
import { ALL_TOPICS } from '@/features/progress/weakSpotsTopicFilter';
import { useQuestionEditor } from '@/features/questions/hooks/useQuestionEditor';
import { useTopicQuestions } from '@/features/questions/hooks/useTopicQuestions';
import * as questionsQueries from '@/features/questions/queries';
import { useStudySettings } from '@/features/study/hooks/useStudySettings';
import { useStudyToday } from '@/features/study/hooks/useStudyToday';
import * as studyQueries from '@/features/study/queries';
import { useTopicSummary } from '@/features/topics/hooks/useTopicSummary';
import { useTopicsList } from '@/features/topics/hooks/useTopicsList';
import * as topicsQueries from '@/features/topics/queries';
import { useTourProgress } from '@/features/tour/hooks/useTourProgress';
import * as tourQueries from '@/features/tour/queries';
import { renderHook } from './hookHarness';

/**
 * Test-only: every Wave B screen of docs/specs/reviewer-query-layer.md, mounted with its real hooks over a real
 * SQLite database, and a count of the reads each screen makes. A test file mocks `react` (harness), `expo-router`
 * (stub), `@/db/client` (its memory database) and wraps every feature query module (each `read*` export a
 * pass-through `vi.fn`, built in the test's `vi.hoisted`, because a mock factory cannot import this module), then
 * imports this module dynamically. Each `read*` function is then a spy that still reads the real database, so a
 * count here is one read of one screen's query, with the real data behind it.
 */

export const IDS = {
  topic: 'topic-pagbasa',
  otherTopic: 'topic-kasaysayan',
  question: 'q-multiple',
  exam: 'exam-pagbasa',
  finished: 'attempt-finished',
  taking: 'attempt-taking',
  essay: 'attempt-finished-essay',
} as const;

/** Home's strip and the Topics tab hold the same list with two page sizes (G6). */
export const HOME_TOPICS = 3;
export const EVERY_TOPIC = 100_000;

const FINISHED_QUESTIONS: AttemptQuestion[] = [
  { ...buildAttemptQuestions(IDS.finished)[0] },
  { id: IDS.essay, attemptId: IDS.finished, position: 2, type: 'essay', question: 'Ipaliwanag ang osmosis.', point: 2, answer: null, choices: null },
];

/**
 * A phone with work on it: a topic of 4 questions (Filipino title with ñ) and an empty one, one exam from the first
 * topic with a finished attempt (an essay not yet marked: 1 of 3) and a second attempt in progress.
 */
export async function seedPhone(database: SQLiteDatabase): Promise<void> {
  await insertTopic(database, buildTopic({ id: IDS.topic, title: 'Señora Ñañez: Pagbasa', updatedAt: 1_000 }));
  for (const question of buildOneOfEachType(IDS.topic)) await insertQuestion(database, question, 1_000);
  await insertTopic(database, buildTopic({ id: IDS.otherTopic, title: 'Kasaysayan 📚', updatedAt: 2_000 }));
  await insertExamWithFirstAttempt(
    database,
    buildExam({ id: IDS.exam, topicId: IDS.topic, name: 'Pagbasa quiz', itemCount: 2 }),
    buildAttempt({ id: IDS.finished, examId: IDS.exam, status: 'finished', startedAt: 5_000, finishedAt: 6_000, score: 1, totalPoints: 3, elapsedSeconds: 60 }),
    FINISHED_QUESTIONS,
  );
  await saveAttemptAnswer(database, { id: 'answer-1', attemptQuestionId: FINISHED_QUESTIONS[0].id, givenAnswer: '0', isCorrect: true, isFlagged: false });
  await saveAttemptAnswer(database, { id: 'answer-2', attemptQuestionId: IDS.essay, givenAnswer: 'Tubig na tumatawid.', isCorrect: null, isFlagged: false });
  await insertAttemptWithQuestions(
    database,
    buildAttempt({ id: IDS.taking, examId: IDS.exam, attemptNumber: 2, chargeId: 'charge-2', status: 'in_progress', startedAt: 7_000 }),
    buildAttemptQuestions(IDS.taking),
  );
}

const keepChoice = () => undefined;
const toldForm = () => undefined;

/** Every screen, by the hooks it calls. The tour overlay lives in the root layout and has no navigation focus. */
const useHomeScreen = () => ({ topics: useTopicsList(HOME_TOPICS), reviewed: useContinueReviewing(3), pending: usePendingCharges(), upNext: useUpNext(), study: useStudyToday() });
const useTopicsTabScreen = () => useTopicsList(EVERY_TOPIC);
const useTopicScreen = () => ({ summary: useTopicSummary(IDS.topic), questions: useTopicQuestions(IDS.topic, '') });
const useEditorScreen = () => useQuestionEditor(IDS.question);
const useFlashcardsScreen = () => useFlashcardData(IDS.topic);
const useExamsTabScreen = () => ({ pages: useExamPages(), lastTaken: useLastTakenDates(true) });
const useNewExamScreen = () => useExamTopic(IDS.topic, toldForm);
const useTakeScreen = () => useAttemptToTake(IDS.taking, 0);
const useResultsScreen = () => useResults(IDS.finished);
const useDetailScreen = () => useExamDetail(IDS.exam);
const useProgressScreen = () => useWeakSpots(ALL_TOPICS, keepChoice);
const useSettingsScreen = () => ({ study: useStudySettings(), backup: useBackupSetting(), lowPoints: useLowPointsAlert() });
const useTourOverlay = () => useTourProgress('tour', '/');

function mountScreens() {
  return {
    home: renderHook(useHomeScreen),
    topicsTab: renderHook(useTopicsTabScreen),
    topic: renderHook(useTopicScreen),
    editor: renderHook(useEditorScreen),
    flashcards: renderHook(useFlashcardsScreen),
    examsTab: renderHook(useExamsTabScreen),
    newExam: renderHook(useNewExamScreen),
    take: renderHook(useTakeScreen),
    results: renderHook(useResultsScreen),
    detail: renderHook(useDetailScreen),
    progress: renderHook(useProgressScreen),
    settings: renderHook(useSettingsScreen),
    tour: renderHook(useTourOverlay),
  };
}

export type ScreenName = keyof ReturnType<typeof mountScreens>;
export const SCREEN_NAMES: ScreenName[] = ['home', 'topicsTab', 'topic', 'editor', 'flashcards', 'examsTab', 'newExam', 'take', 'results', 'detail', 'progress', 'settings', 'tour'];

/** The reads each screen makes, one counter per query. */
export const SCREEN_READS = {
  home: ['homeTopics', 'reviewed', 'pendingCharges', 'upNext', 'studyToday'],
  topicsTab: ['topicsTab'],
  topic: ['topicSummary', 'questionList'],
  editor: ['questionDetail'],
  flashcards: ['flashcards'],
  examsTab: ['examsList', 'lastTaken'],
  newExam: ['examChoice'],
  take: ['take'],
  results: ['results'],
  detail: ['examDetail', 'examScores'],
  progress: ['weakSpots'],
  settings: ['studySettings', 'backupSetting', 'lowPointsAlert'],
  tour: ['tour'],
} as const satisfies Record<ScreenName, readonly string[]>;
export type ReadName = (typeof SCREEN_READS)[ScreenName][number];
export const READ_NAMES = Object.values(SCREEN_READS).flat() as ReadName[];
/** The spec's `always` queries in this set: they read on every return to the front. */
export const ALWAYS_READS: readonly ReadName[] = ['upNext', 'studyToday', 'lowPointsAlert'];

function callsOf(read: unknown): unknown[][] {
  if (!vi.isMockFunction(read)) throw new Error('A query read is not wrapped: wrap its module in the vi.mock lines of the test file.');
  return read.mock.calls;
}

const topicPageLimit = (call: unknown[]) => (call[0] as { limit: number }).limit;

export function countReads(): Record<ReadName, number> {
  const topicPages = callsOf(topicsQueries.readTopicsPage);
  return {
    homeTopics: topicPages.filter((call) => topicPageLimit(call) < EVERY_TOPIC).length,
    topicsTab: topicPages.filter((call) => topicPageLimit(call) >= EVERY_TOPIC).length,
    reviewed: callsOf(examsQueries.readReviewedExams).length,
    pendingCharges: callsOf(examsQueries.readPendingChargeCount).length,
    upNext: callsOf(examsQueries.readUpNext).length,
    studyToday: callsOf(studyQueries.readStudyToday).length,
    topicSummary: callsOf(topicsQueries.readTopicSummary).length,
    questionList: callsOf(questionsQueries.readQuestionFeed).length,
    questionDetail: callsOf(questionsQueries.readQuestionDetail).length,
    flashcards: callsOf(deckQueries.readFlashcardDeck).length,
    examsList: callsOf(examsQueries.readExamsPage).length,
    lastTaken: callsOf(examsQueries.readLastTakenDates).length,
    examChoice: callsOf(examsQueries.readExamChoice).length,
    take: callsOf(attemptQueries.readAttemptToTake).length,
    results: callsOf(attemptQueries.readResults).length,
    examDetail: callsOf(examDetailQueries.readExamDetail).length,
    examScores: callsOf(examDetailQueries.readExamScores).length,
    weakSpots: callsOf(progressQueries.readWeakSpots).length,
    // The tour's Done tick for Study goals reads the same settings once per tour read: that read is counted as `tour`.
    studySettings: callsOf(studyQueries.readStudySettingsView).length - callsOf(tourQueries.readTourProgress).length,
    backupSetting: callsOf(backupQueries.readBackupSettingNow).length,
    lowPointsAlert: callsOf(lowPointsQueries.readLowPointsAlert).length,
    tour: callsOf(tourQueries.readTourProgress).length,
  };
}

/** Reads since `before`, leaving out the counters that did not move. */
export function readsSince(before: Record<ReadName, number>): Partial<Record<ReadName, number>> {
  const now = countReads();
  return Object.fromEntries(READ_NAMES.filter((name) => now[name] !== before[name]).map((name) => [name, now[name] - before[name]]));
}

/**
 * Opens every screen, then puts `front` in front and every other route screen behind it. Each `open` is a real
 * mount, so the first read of each query happens here.
 */
export function openEveryScreen(front: ScreenName) {
  const screens = mountScreens();
  const focused = new Set<ScreenName>(SCREEN_NAMES);
  let inFront: ScreenName = front;

  /** Brings `name` to the front: the screen in front goes behind. The tour overlay has no focus to change. */
  const show = (name: ScreenName) => {
    inFront = name;
    for (const other of SCREEN_NAMES) {
      if (other === 'tour') continue;
      if (other === name && !focused.has(other)) {
        focused.add(other);
        screens[other].focus();
      }
      if (other !== name && focused.has(other)) {
        focused.delete(other);
        screens[other].blur();
      }
    }
  };
  show(front);
  const renderCounts = () => Object.fromEntries(SCREEN_NAMES.map((name) => [name, screens[name].renderCount])) as Record<ScreenName, number>;
  const setsAfterUnmount = () => SCREEN_NAMES.reduce((total, name) => total + screens[name].setsAfterUnmount, 0);
  return { screens, show, front: () => inFront, renderCounts, setsAfterUnmount };
}
