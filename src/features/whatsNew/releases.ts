/**
 * What's new, bundled so it opens with no signal and needs no server. Newest first.
 * A new store build adds its entry here: the first one must match the installed version (a test holds it).
 *
 * Gradely Reviewer was public for the first time at 1.0 (earlier 1.0 and 1.1 builds were tests), so this holds one
 * launch card for someone who just installed it. Add a newer entry above it for each later store build.
 *
 * `date` is the release day as `YYYY-MM-DD`. It stays null until the launch day is known (set it on release day),
 * so the card shows the version alone.
 */
export type Release = { version: string; date: string | null; notes: string[] };

export const RELEASES: readonly Release[] = [
  {
    version: '1.0',
    date: null,
    notes: [
      'Write your own topics and questions: multiple choice, true or false, identification and essay.',
      'Choose your education level when you set up. Under New topic, import ready-made topics for your level. Changing your level later costs 50 points and deletes your topics, questions, exams and progress on this phone.',
      'Import questions from an Excel sheet, or export a topic to one.',
      'Study with flashcards. They work without internet.',
      'Make an exam from a topic. Each item costs 0.25 points. Before points are used to make, schedule or retake an exam, the app asks Yes or No.',
      'Take exams, see your score and retake the items you missed. Results has Flashcards and Progress for the topic you just took.',
      'After you submit, the app shows Checking your answers for 3 seconds. A score of 75% or more passes and shows confetti, unless an essay is still waiting to be marked.',
      "Home shows one next step and a strip with today's items and your last score.",
      'Daily inspiration shows a short motivational quote when you open the app. In Settings, under Notifications, Show it lets you pick Every time or Once a day. The quote changes every 12 hours. See the current quote opens it any time.',
      'Progress shows TODAY and RECENT SCORES, where you can set a daily goal or exam date. Weak spots shows your weakest topic and the type of question you miss most.',
      'Play music while you take an exam: songs from your phone, links to audio files, or four bright built-in piano pieces by Bach. Turn it on in Settings, under Music.',
      'Settings has the tour, a step-by-step guide, Data summary, FAQ, Fix a problem and Send feedback.',
      'Buy points in the app. Points are not real money. If you are under 13, ask a parent first. Back up your topics to restore them on a new phone.',
      'Gradely Reviewer is for ages 11 and up. Ages 11 and 12 need a parent or guardian to agree.',
      'Exam questions are easier to read. Each question now sits on a white card, and the answer buttons have clearer edges.',
      'Templates now list every subject for your level. Open a subject to see its topics and add one at a time. Subjects without topics say Coming soon.',
    ],
  },
];
