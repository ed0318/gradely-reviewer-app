import { Platform } from 'react-native';
import { buildKeepItSafePart } from './guideKeepItSafe';
import type { GuidePart } from './guideTypes';

/**
 * How to use the Reviewer, from a first topic to exam day (copy: docs/specs/reviewer-guide-and-tour.md).
 * Kept as plain data: when a screen or a label changes, the step that names it is one string here.
 * Every step is open to everyone; the Reviewer has points, not plans.
 */
export function buildGuideParts(isIphone: boolean): GuidePart[] {
  return [
    {
      label: 'GET STARTED',
      steps: [
        {
          title: 'Find your way around Home',
          summary: 'Five tabs, and one card that shows what to do next.',
          todo: [
            'Open the Home tab. The tabs at the bottom are Home, Topics, Exams, Progress and Points.',
            'The top card is your next step: continue or start an exam, add questions, or make a new exam.',
            "The strip under it shows today's items and your last score. Tap it to open Progress.",
            'Continue reviewing lists the exams you took. Your topics lists your topics.',
            'Tap your picture at the top to open Settings.',
          ],
          tip: 'Your topics, questions and exams stay on this phone. Only your account and points are online.',
          go: { label: 'Go to Home', href: '/(tabs)' },
        },
        {
          title: 'Make a topic',
          summary: 'A topic is a set of questions. It is free.',
          todo: [
            'Go to Topics → New topic.',
            'Type a title. A subject is optional.',
            'Tap Create topic. The topic opens, ready for questions.',
            'To change the title later, tap ⋮ → Rename topic.',
          ],
          go: { label: 'Go to Topics', href: '/(tabs)/topics' },
        },
        {
          title: 'Add questions',
          summary: 'Write each question and its answer.',
          todo: [
            'Open a topic and tap Write a question. Once it has questions, tap Add question.',
            'Pick a type: Multiple choice, True or false, Identification or Essay.',
            'Type the question and its answer. A multiple choice question needs 2 to 6 choices.',
            'Tap Next question to save it and write another of the same type. Tap Done when you finish.',
            'Swipe a question to delete it. Tap Undo if it was a mistake.',
          ],
          go: { label: 'Go to Topics', href: '/(tabs)/topics' },
        },
        {
          title: 'Import questions from templates',
          summary: 'Fill a topic with practice questions for your level.',
          todo: [
            'Open a topic. On a new topic, tap Import from templates. Otherwise tap ⋮, then Import questions from templates.',
            'Pick a subject. Board exam students pick the board first.',
            'Tick a whole set, or tap the arrow and tick the questions you want.',
            'Tap the Import button. It shows how many questions will be added.',
            'Check the answers. Tap a question to fix it. Swipe a question to delete it.',
          ],
          tip: 'Importing and studying are free. An exam costs 0.25 points for each item.',
          go: { label: 'Go to Topics', href: '/(tabs)/topics' },
        },
        {
          title: 'Import questions from Excel',
          summary: 'Fill in a spreadsheet once instead of typing each question.',
          todo: [
            'Open a topic. On a new topic, tap Import from Excel. Otherwise tap ⋮, then Import questions from Excel.',
            'Tap Download the template and fill it in with Excel or Google Sheets.',
            'Tap Choose an Excel file and pick your .xlsx, .xls or .csv file.',
            'Check the preview. Rows that need a fix are listed.',
            'Tap the Import button. It shows how many questions will be added.',
          ],
          tip: 'A question sheet made for the Gradely teacher app works here too.',
          go: { label: 'Go to Topics', href: '/(tabs)/topics' },
        },
      ],
    },
    {
      label: 'PRACTISE',
      steps: [
        {
          title: 'Study with flashcards',
          summary: 'Free, and it works without internet.',
          todo: [
            'Open a topic and tap Study with flashcards.',
            'Choose the ORDER, In order or Shuffled, and the CARDS, All or Still learning.',
            'Tap Start. On each card, tap Knew it or Still learning.',
            'Before an exam, open the exam and tap Study the topic’s flashcards. This does not start the exam.',
          ],
          tip: 'The topic needs at least 1 question. Clear my marks starts the deck again.',
          go: { label: 'Go to Topics', href: '/(tabs)/topics' },
        },
        {
          title: 'Track your progress',
          summary: 'See how you are doing, and what you miss most.',
          todo: [
            'Take an exam first, so there is something to show.',
            'Open the Progress tab. TODAY shows your daily goal and exam date. Tap Set a daily goal or Set your exam date to add them. The exam date is your real exam, not one you make here.',
            'RECENT SCORES shows your last 10 scores and their average.',
            'Under WEAK SPOTS, open Most missed, then tap an exam to review that attempt.',
            'Use the TOPIC field to look at one topic. Or open a topic and tap See progress for this topic.',
          ],
          tip: 'On Results, Retake the 5 I missed practises only those items. See step 9. On Results, tap Progress to see this topic.',
          go: { label: 'Go to Progress', href: '/(tabs)/progress' },
        },
      ],
    },
    {
      label: 'TAKE EXAMS',
      steps: [
        {
          title: 'Make an exam',
          summary: 'From one topic. Each item costs 0.25 points.',
          todo: [
            'Make a topic and add questions first. Then go to Exams → New exam.',
            'Under QUESTIONS FROM, tap Change to pick the topic. Type an EXAM NAME.',
            'If the topic has no questions yet, tap Add questions to it.',
            'Turn on Shuffle questions and Shuffle choices if you want them.',
            'Check the price at the bottom. It is 0.25 points per item.',
            'Tap Create & start to begin now. Or turn on Schedule it, pick a date and time, and tap Schedule exam.',
          ],
          tip: 'New exams need internet, because the points are charged when the exam is made.',
          go: { label: 'Go to Exams', href: '/(tabs)/exams' },
        },
        {
          title: 'Take it, read your results',
          summary: 'Start, answer, then see what you missed.',
          todo: [
            'On the Exams tab, tap an exam.',
            'Tap Start. If you stopped halfway, tap Continue.',
            'A scheduled exam can be taken early. Tap Start now.',
            'Tap Flag at the top to mark a question you want to come back to.',
            'When you finish, Results shows your score and each answer.',
            'Under your score, tap Flashcards to study that topic, or Progress to see how you are doing in it.',
            'To read it again, open the exam and tap Review.',
          ],
          go: { label: 'Go to Exams', href: '/(tabs)/exams' },
        },
        {
          title: 'Retake, or retake what you missed',
          summary: 'Try the whole exam again, or only some items.',
          todo: [
            'Open the exam and tap Retake. The price shows on the button.',
            'On Results, tap Retake, shuffled for the whole exam in a new order.',
            'Tap Retake the 5 I missed to practise only those items. Retake the 3 I flagged does the same for flagged ones.',
            'Every retake is charged when it starts, so you need internet.',
          ],
          tip: 'A retake of only some items costs less, because it has fewer items.',
          go: { label: 'Go to Exams', href: '/(tabs)/exams' },
        },
      ],
    },
    {
      label: 'STAY ON TRACK',
      steps: [
        {
          title: 'Set your exam date and daily goal',
          summary: 'Home and Progress then show the days left and your progress.',
          todo: [
            'Tap your picture to open Settings, then open Study goals.',
            'Tap Exam date and pick the day of your real exam, such as a board exam or school exam.',
            'Tap Daily goal and type how many questions to study a day, from 1 to 500.',
            'Or open Progress and tap Set a daily goal.',
            'Turn on Show streak to see your streak on Home.',
          ],
          tip: 'The exam date is not linked to the exams you make. You can clear any of them. A cleared exam date reads Off.',
          go: { label: 'Open Settings', href: '/settings' },
        },
        {
          title: 'Get a daily reminder',
          summary: 'A notification on this phone, at the time you pick.',
          todo: [
            'Open Settings, then Study goals.',
            'Turn on Daily reminder.',
            'Tap Reminder time and pick the time.',
            'If your phone asks, allow notifications. If you said no before, tap Open settings in the note and turn them on.',
          ],
          tip: 'The reminder is made on this phone, so it works without internet. Exam reminders are set on each exam, when you schedule it.',
          go: { label: 'Open Settings', href: '/settings' },
        },
      ],
    },
    {
      label: 'POINTS',
      steps: [
        {
          title: 'Buy points',
          summary: 'Points pay for exams and retakes. Topics and flashcards are free.',
          todo: [
            'Go to Points → Buy points.',
            'Pick a pack. The price is on each one.',
            'Tap the Buy button at the bottom. It shows the points and the price.',
            'You need internet to buy.',
          ],
          tip: '1 item costs 0.25 points, so 4 points pay for 16 items.',
          go: { label: 'Open Buy points', href: '/points/buy' },
        },
        {
          title: 'Share your User ID',
          summary: 'Friends need it to send you points.',
          todo: ['Go to Settings → Profile.', 'Find USER ID.', 'Tap Copy or Share.'],
          tip: 'Anyone with your User ID can see your first name and last initial. They cannot see your email.',
          go: { label: 'Open Profile', href: '/settings/profile' },
        },
        {
          title: 'Send points to a friend',
          summary: 'Give points you bought to a friend or a fellow reviewee.',
          todo: [
            'Go to Points → Send points.',
            'Type Their User ID, or tap Paste. Your friend finds it in Settings → Profile.',
            'Type Points to send. The note under it shows the most you can send.',
            'Tap Continue, check To, Amount and After, then tap the Send button.',
          ],
          tip: 'Only points you bought can be sent. If you have none, tap Buy points.',
          go: { label: 'Open Send points', href: '/points/send' },
        },
        {
          title: 'See your history and set a low points alert',
          summary: 'Every charge is listed.',
          todo: [
            'Go to Settings → Points & history, or Points → History.',
            'Use the search to find one charge.',
            'To get a warning, open Settings → Notifications and turn on Low points alert.',
            'Tap Alert me below and type the number of points.',
          ],
          tip: 'The alert is a notification on this phone.',
          go: { label: 'Open Points & history', href: '/points/history' },
        },
      ],
    },
    buildKeepItSafePart(isIphone),
  ];
}

export const GUIDE_PARTS: GuidePart[] = buildGuideParts(Platform.OS === 'ios');

export const GUIDE_STEP_COUNT = GUIDE_PARTS.reduce((count, part) => count + part.steps.length, 0);

/** How many steps come before each part, so the numbers carry on across parts. */
export const GUIDE_FIRST_STEP_NUMBERS: number[] = GUIDE_PARTS.map((_, index) =>
  GUIDE_PARTS.slice(0, index).reduce((count, part) => count + part.steps.length, 0),
);
