/**
 * What's new, bundled so it opens with no signal and needs no server. Newest first.
 * A new store build adds its entry here: the first one must match the installed version (a test holds it).
 *
 * `date` is the release day as `YYYY-MM-DD`. The 1.0 day is not recorded in the repository, so it has none and its
 * card shows the version alone.
 */
export type Release = { version: string; date: string | null; notes: string[] };

export const RELEASES: readonly Release[] = [
  {
    version: '1.1',
    date: '2026-12-13',
    notes: [
      'Take the tour and a step-by-step guide, to learn every part of the app. Find them in Settings.',
      'Pick your city when you set up. You can change it any time in Profile.',
      'Weak spots in Progress shows your weakest topic and the type of question you miss most.',
      'Points history shows refunds, and a balance below zero if a refund takes points back.',
      'New in Settings: Data summary, FAQ, Fix a problem and Send feedback.',
      'Sign-up asks you to confirm that you are 16 or older.',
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
