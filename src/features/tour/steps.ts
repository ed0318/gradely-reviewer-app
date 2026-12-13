/**
 * The tour's twelve steps, worded for the app as its buttons are labelled today
 * (copy: docs/specs/reviewer-guide-and-tour.md, Copy and Show me hints). Plain data: when a
 * label changes, the step that names it is one string here.
 *
 * The tour only points. Each step is a short chain of `links`, one per screen: the last one
 * is the final target, and the way there (a tab, the account button, Back) comes from
 * `resolveLink` and `tourEntryLinks`.
 */

/** Something on a screen the tour can point at. Each is wrapped in a `TourTarget`. */
export type TargetId =
  | 'tab.home'
  | 'tab.topics'
  | 'tab.exams'
  | 'tab.progress'
  | 'header.points'
  | 'header.account'
  | 'nav.back'
  | 'home.start'
  | 'topics.new'
  | 'topics.firstRow'
  | 'topics.emptyNew'
  | 'topic.addQuestion'
  | 'topic.menu'
  | 'topic.flashcards'
  | 'exams.new'
  | 'exams.firstRow'
  | 'exams.emptyNew'
  | 'examDetail.primary'
  | 'progress.mostMissed'
  | 'progress.newExam'
  | 'settings.studyGoals'
  | 'settings.backup'
  | 'points.buy'
  | 'points.send';

/** The screen a step is about, as expo-router reports its pathname. Nothing navigates there: the tour only points. */
export type StepPlace = '/' | '/topics' | '/exams' | '/progress' | '/points' | '/settings';

/** Which screen a link sits on. 'topic' is `topic/[id]` and 'examDetail' is `exams/[id]`. */
export type LinkScreen = StepPlace | 'topic' | 'examDetail';

export type StepHint = { title: string; body: string };

export type TourLink = {
  on: LinkScreen;
  target: TargetId;
  hint: StepHint;
  /** What to light when the screen has no `target` because there is nothing to open yet: the control that makes it. Tapping it ends the chain. */
  fallback?: { target: TargetId; hint: StepHint };
};

/** What the phone already holds, which marks the steps that make something done. */
export type TourProgress = { topicCount: number; questionCount: number; examCount: number; hasStudyGoal: boolean };

export type TourStep = {
  title: string;
  /** Why the step matters, in one line. */
  why: string;
  /** What to do, in order. */
  todo: string[];
  place: StepPlace;
  /** One to three links, in order. The last is the final target. */
  links: TourLink[];
  /** Whether the phone already has what this step makes. Left out: never marked done. */
  done?: (progress: TourProgress) => boolean;
};

const hint = (title: string, body: string): StepHint => ({ title, body });

export const TOUR_STEPS: TourStep[] = [
  {
    title: 'Home',
    why: 'Home shows what to do next: your points, your next exam, your study goal and your topics.',
    todo: ['Up next shows your next exam', 'New topic and New exam start something', 'Continue reviewing lists your exams', 'Your topics lists your topics'],
    place: '/',
    links: [{ on: '/', target: 'home.start', hint: hint('Start here', 'New topic holds your questions. New exam tests you.') }],
    done: () => true,
  },
  {
    title: 'Topics',
    why: 'A topic is a set of questions you write. It is free, and it stays on this phone.',
    todo: ['Open the Topics tab, tap New topic', 'Type a title', 'Tap Create topic'],
    place: '/topics',
    links: [
      {
        on: '/topics',
        target: 'topics.new',
        hint: hint('Tap New topic', 'Type a title, then tap Create topic.'),
        // An empty Topics tab shows only the button in its content, not the one in the header.
        fallback: { target: 'topics.emptyNew', hint: hint('Tap New topic', 'Type a title, then tap Create topic.') },
      },
    ],
    done: (progress) => progress.topicCount > 0,
  },
  {
    title: 'Questions',
    why: 'Write questions inside a topic. Types: multiple choice, true or false, identification and essay.',
    todo: ['Open the Topics tab, open a topic', 'Tap Add question', 'Type the question, then its answer', 'Pick another type if you need one'],
    place: '/topics',
    links: [
      {
        on: '/topics',
        target: 'topics.firstRow',
        hint: hint('Tap a topic', 'Add question is inside.'),
        fallback: { target: 'topics.emptyNew', hint: hint('Tap New topic', 'Make a topic first. Questions go inside it.') },
      },
      { on: 'topic', target: 'topic.addQuestion', hint: hint('Tap Add question', 'Type the question, then its answer.') },
    ],
    done: (progress) => progress.questionCount > 0,
  },
  {
    title: 'Import from Excel',
    why: "Fill in a spreadsheet once instead of typing each question. Gradely's question sheet works too.",
    todo: ['Open a topic, tap ⋮', 'Tap Import questions from Excel', 'Fill the template, tap Choose an Excel file', 'Check the preview, then tap Import'],
    place: '/topics',
    links: [
      {
        on: '/topics',
        target: 'topics.firstRow',
        hint: hint('Tap a topic', 'Import is in its ⋮ menu.'),
        fallback: { target: 'topics.emptyNew', hint: hint('Tap New topic', 'Make a topic, then import into it from its ⋮.') },
      },
      { on: 'topic', target: 'topic.menu', hint: hint('Tap ⋮', 'Then tap Import questions from Excel.') },
    ],
  },
  {
    title: 'New exam',
    why: 'An exam is made from one topic\'s questions. Each item costs 0.25 points.',
    todo: ['Open the Exams tab, tap New exam', 'Pick the topic and name the exam', 'Check the price: 0.25 points per item', 'Tap Create & start, or Schedule exam'],
    place: '/exams',
    links: [
      {
        on: '/exams',
        target: 'exams.new',
        hint: hint('Tap New exam', '0.25 points per item. The price shows on the button.'),
        // An empty Exams tab shows only the button in its content, not the one in the header.
        fallback: { target: 'exams.emptyNew', hint: hint('Tap New exam', '0.25 points per item. The price shows on the button.') },
      },
    ],
    done: (progress) => progress.examCount > 0,
  },
  {
    title: 'Take and retake',
    why: 'Take an exam, read your score, then try again to do better.',
    todo: ['Open an exam on the Exams tab', 'Tap Start, or Continue if you stopped', 'When you finish, Results shows your score', 'Tap Retake. The price shows on the button'],
    place: '/exams',
    links: [
      {
        on: '/exams',
        target: 'exams.firstRow',
        hint: hint('Tap an exam', 'Start, Results and Retake are inside.'),
        fallback: { target: 'exams.emptyNew', hint: hint('Tap New exam', 'Make an exam first. Then you can take it.') },
      },
      { on: 'examDetail', target: 'examDetail.primary', hint: hint('Tap Start or Continue', 'Retake shows its price on the button.') },
    ],
  },
  {
    title: 'Flashcards',
    why: 'Flashcards are free and work without internet. The topic needs at least 1 question.',
    todo: ['Open the Topics tab, open a topic', 'Tap Study with flashcards', 'Tap Knew it or Still learning on each card', "Before an exam: Study the topic's flashcards"],
    place: '/topics',
    links: [
      {
        on: '/topics',
        target: 'topics.firstRow',
        hint: hint('Tap a topic', 'Flashcards are inside. Free, no internet.'),
        fallback: { target: 'topics.emptyNew', hint: hint('Tap New topic', 'Flashcards need a topic with 1 question or more.') },
      },
      {
        on: 'topic',
        target: 'topic.flashcards',
        hint: hint('Tap Study with flashcards', 'Tap Knew it or Still learning on each card.'),
        fallback: { target: 'topic.addQuestion', hint: hint('Add a question first', 'Flashcards need 1 question or more.') },
      },
    ],
  },
  {
    title: 'Weak spots',
    why: 'See the questions you miss most, across all your exams.',
    todo: ['Take an exam first', 'Open the Progress tab, read TOTAL MISSED', 'Under Most missed, tap an exam to review it', 'On Results, tap Retake the 5 I missed (the number is yours)'],
    place: '/progress',
    links: [
      {
        on: '/progress',
        target: 'progress.mostMissed',
        hint: hint('Tap Most missed', 'Under TOTAL MISSED. Tap an exam to review it.'),
        fallback: { target: 'progress.newExam', hint: hint('Tap New exam', 'Finish an exam and your weak spots show up here.') },
      },
    ],
  },
  {
    title: 'Study goals',
    why: 'Set an exam date and a daily goal. Home then shows how you are doing.',
    todo: ['Open Settings and find Study goals', 'Tap Exam date and Daily goal to set them', 'Turn on Daily reminder and pick a time', 'Turn on Show streak to see it on Home'],
    place: '/settings',
    links: [{ on: '/settings', target: 'settings.studyGoals', hint: hint('Tap Study goals', 'Pick an Exam date and a Daily goal. Each can be off.') }],
    done: (progress) => progress.hasStudyGoal,
  },
  {
    title: 'Backup',
    why: 'A backup keeps your topics and exams safe if you lose your phone. It is locked to your account.',
    todo: ['Open Settings, tap Your data', 'Tap Backup and restore, then Back up now'],
    place: '/settings',
    links: [{ on: '/settings', target: 'settings.backup', hint: hint('Tap Your data', 'Then Backup and restore, then Back up now.') }],
  },
  {
    title: 'Buy points',
    why: 'Points pay for exams and retakes. Topics and flashcards are free.',
    todo: ['Tap your points, top right', 'Tap Buy points', 'Pick a pack, then tap the Buy button', 'You need internet to buy'],
    place: '/points',
    links: [{ on: '/points', target: 'points.buy', hint: hint('Tap Buy points', 'Pick a pack, then tap the Buy button. Needs internet.') }],
  },
  {
    title: 'Send points',
    why: 'Only points you bought can be sent, to a friend with a Gradely Reviewer account.',
    todo: ['Tap your points, top right, then Send points', 'Type Their User ID and Points to send', 'Tap Continue, check it, then tap Send', 'See every charge in Settings → Points & history'],
    place: '/points',
    links: [{ on: '/points', target: 'points.send', hint: hint('Tap Send points', 'Type their User ID and how many. Only bought points go.') }],
  },
];

export const TOUR_LENGTH = TOUR_STEPS.length;

/** Under the to-do when Show me found nothing to light on the screen (D17). */
export const TOUR_MISSED_NOTE = "It isn't on this screen right now. Follow the steps above.";

/** About how long the whole tour takes, for the Settings row. */
export const TOUR_MINUTES = 8;

/** The index of the Topics step. A phone with no topics yet starts the tour at Home (step 0), not at Topics, so it sees what Home shows before it is asked to make one. */
const STEP_TOPICS = 1;

/**
 * Where "Take the tour" starts: the first step the phone has not earned, gradely-app's rule.
 * Home (always done) and an empty phone start at Home, and so does a phone that has earned everything.
 */
export function firstStepNotDone(progress: TourProgress | null): number {
  if (!progress) return 0;
  const index = TOUR_STEPS.findIndex((step) => !!step.done && !step.done(progress));
  return index <= STEP_TOPICS ? 0 : index;
}
