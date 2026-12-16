/**
 * What's new, bundled so it opens with no signal and needs no server. Newest first.
 * A new store build adds its entry here: the first one must match the installed version (a test holds it).
 *
 * `date` is the release day as `YYYY-MM-DD`. The 1.0 day is not recorded in the repository, and 1.1 has none until it
 * is released (set it on release day), so those cards show the version alone.
 */
export type Release = { version: string; date: string | null; notes: string[] };

export const RELEASES: readonly Release[] = [
  {
    version: '1.1',
    date: null,
    notes: [
      'Home shows one next step: continue an exam, add questions or make a new exam.',
      "A strip on Home shows today's items and your last score.",
      'Progress now starts with TODAY and RECENT SCORES. Set a daily goal or exam date right there.',
      'A new topic starts with Write a question and Import from Excel.',
      'Next question saves your question and opens a new one of the same type.',
      'Results has Flashcards and Progress for the topic you just took.',
      'New exam on a topic with no questions now takes you to add them.',
      'Take the tour and a step-by-step guide, to learn every part of the app. Find them in Settings.',
      'Pick your city when you set up. You can change it any time in Profile.',
      'Weak spots in Progress shows your weakest topic and the type of question you miss most.',
      'Points history shows refunds, and a balance below zero if a refund takes points back.',
      'New in Settings: Data summary, FAQ, Fix a problem and Send feedback.',
      'Gradely Reviewer is now for ages 11 and up. Sign-up asks for your birth month and year, and ages 11 and 12 need a parent or guardian to agree.',
      'Buy points now says that points are not real money, and asks you to ask a parent first if you are under 13.',
      "Screens fit large text better, and Add question stays above your phone's buttons.",
      'Empty Topics and Exams tabs show one New button. Results no longer has a delete button: delete an exam from its ⋮ menu.',
    ],
  },
  {
    version: '1.0',
    date: null,
    notes: [
      'Write your own topics and questions: multiple choice, true or false, identification and essay.',
      'Import questions from an Excel sheet, or export a topic to one.',
      'Study with flashcards. They work without internet.',
      'Make an exam from a topic. Each item costs 0.25 points.',
      'Take exams, see your score and retake the items you missed.',
      'Buy points in the app, and back up your topics to restore them on a new phone.',
    ],
  },
];
