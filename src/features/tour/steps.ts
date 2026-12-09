import type { LocalDataSummary } from '@/db/repositories/localData';

/**
 * The tour's eight steps, worded for the app as its buttons are labelled today
 * (copy: docs/specs/reviewer-feature-tour.md). Plain data: when a label
 * changes, the step that names it is one string here.
 */

/** Something on a screen the tour can point at. Each is wrapped in a `TourTarget`. */
export type TargetId = 'topics.new' | 'exams.new' | 'settings.studyGoals';

/** Where a step's Show me goes. */
export type StepPlace = { kind: 'route'; href: '/(tabs)' | '/(tabs)/topics' | '/(tabs)/exams' | '/(tabs)/progress' | '/(tabs)/points' | '/settings' };

/** What the phone already holds, which marks the steps that make something done. */
export type TourProgress = Pick<LocalDataSummary, 'topicCount' | 'questionCount' | 'examCount'>;

export type TourStep = {
  title: string;
  /** Why the step matters, in one line. */
  why: string;
  /** What to do, in order. */
  todo: string[];
  place: StepPlace;
  /** What Show me lights up. Left out for a step that is only looked at: its main button opens the screen and the card stays. */
  target?: TargetId;
  /** Over the lit button: what to tap, and what comes after. */
  hint?: { title: string; body: string };
  /** Whether the phone already has what this step makes. Left out: never marked done. */
  done?: (progress: TourProgress) => boolean;
};

const hasTopicAndQuestion = (progress: TourProgress) => progress.topicCount > 0 && progress.questionCount > 0;
const hasExam = (progress: TourProgress) => progress.examCount > 0;

export const TOUR_STEPS: TourStep[] = [
  {
    title: 'Home',
    why: 'Home shows what to do next: your points, the exam coming up and your topics.',
    todo: ['Look at the New exam and New topic cards', 'Continue reviewing lists your exams', 'Your topics lists your topics'],
    place: { kind: 'route', href: '/(tabs)' },
  },
  {
    title: 'Topics and questions',
    why: 'A topic is a set of questions you write. It is free, and it stays on this phone.',
    todo: [
      'Open the Topics tab, tap New topic',
      'Type a title, then tap Create topic',
      'Open the topic, tap Add question',
      'Or use ⋮ → Import questions from Excel',
    ],
    place: { kind: 'route', href: '/(tabs)/topics' },
    target: 'topics.new',
    hint: { title: 'Tap New topic', body: 'Give it a title, then tap Create topic. Add your questions next.' },
    done: hasTopicAndQuestion,
  },
  {
    title: 'New exam and points',
    why: 'An exam is made from the questions in one topic. Each item costs 0.25 point.',
    todo: [
      'Open the Exams tab, tap New exam',
      'Pick the topic and name the exam',
      'Check the price: 0.25 point per item',
      'Tap Create & start, or Schedule exam',
    ],
    place: { kind: 'route', href: '/(tabs)/exams' },
    target: 'exams.new',
    hint: { title: 'Tap New exam', body: 'Points come off your account when the exam is made, so you need internet. The price shows on the button first.' },
    done: hasExam,
  },
  {
    title: 'Take, results and retake',
    why: 'Take an exam, see your score, then try again to do better.',
    todo: [
      'Open an exam on the Exams tab',
      'Tap Start, or Continue if you stopped',
      'Read your score on Results',
      'Tap Retake to try again. The price shows on the button',
    ],
    place: { kind: 'route', href: '/(tabs)/exams' },
  },
  {
    title: 'Flashcards',
    why: 'Flashcards are free and work without internet.',
    todo: ['Open the Topics tab, open a topic', 'Tap Study with flashcards', 'Go through the cards', 'It needs at least 1 question in the topic'],
    place: { kind: 'route', href: '/(tabs)/topics' },
  },
  {
    title: 'Weak spots',
    why: 'See the questions you miss most, across all your exams.',
    todo: [
      'Take an exam first, so there is something to show',
      'Open the Progress tab and read TOTAL MISSED',
      'Under Most missed, tap an exam to review that attempt',
      'On Results, tap Retake the … I missed to practise them',
    ],
    place: { kind: 'route', href: '/(tabs)/progress' },
  },
  {
    title: 'Study goals',
    why: 'Set an exam date and a daily goal. Home then shows how you are doing.',
    todo: [
      'Open Settings and find Study goals',
      'Tap Exam date and Daily goal to set them',
      'Turn on Daily reminder for a nudge',
      'Turn on Show streak to see it on Home',
    ],
    place: { kind: 'route', href: '/settings' },
    target: 'settings.studyGoals',
    hint: { title: 'Tap Study goals', body: 'Study goals is set in Settings. Pick an Exam date and a Daily goal. You can turn each one off.' },
  },
  {
    title: 'Points',
    why: 'Points pay for exams and retakes. Topics and flashcards are free.',
    todo: [
      'Open the Points tab',
      'Tap Buy points to add points',
      'Tap Send points to give points you bought to a friend',
      'See every charge in Settings → Points & history',
    ],
    place: { kind: 'route', href: '/(tabs)/points' },
  },
];

export const TOUR_LENGTH = TOUR_STEPS.length;

/** Index of the first step a replay starts at: step 1, then 2 until topics and questions exist, then 3 until an exam exists, then 4. */
const STEP_TOPICS = 1;
const STEP_EXAM = 2;
const STEP_TAKE = 3;

/**
 * Where "Take the tour" starts: Home when nothing is earned yet, then the first of
 * the two steps the phone can tick that is still open, and the step after them once both are.
 */
export function firstStepNotDone(progress: TourProgress): number {
  const hasTopics = hasTopicAndQuestion(progress);
  const hasExams = hasExam(progress);
  if (!hasTopics && !hasExams) return 0;
  if (!hasTopics) return STEP_TOPICS;
  if (!hasExams) return STEP_EXAM;
  return STEP_TAKE;
}
