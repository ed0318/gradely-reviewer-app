/**
 * The FAQ, terms and privacy answers (Settings → Help and feedback). Static text, so it opens with no signal.
 *
 * They restate the Reviewer's privacy policy and terms in shorter words: change an answer here in the same pass
 * as the page it comes from (gradely-landing `reviewerLegalContent.ts`). Nothing about ads or Earn is said unless
 * `isEarnOn`, as the rest of the app keeps them out of sight while Earn is off.
 */
export type FaqEntry = { q: string; a: string };
export type FaqSection = { label: string; entries: FaqEntry[] };

/** An answer with one more line, only when Earn is on. */
const withEarnLine = (answer: string, earnLine: string, isEarnOn: boolean) => (isEarnOn ? `${answer} ${earnLine}` : answer);

const howItWorks = (isEarnOn: boolean): FaqEntry[] => [
  {
    q: 'How do exams work and what do they cost?',
    a: 'You make an exam from one of your topics. Each item costs 0.25 points, so a 20-item exam costs 5 points. The price shows before you make it. Points come off when the exam is made, so you need internet then. After that, you can take the exam without internet. A retake costs 0.25 points for each item you retake. Deleting an exam does not give its points back.',
  },
  {
    q: 'Is my exam date linked to the exams I make?',
    a: 'No. The exam date in Study goals is the day of your real exam, such as a board exam, CSE or school exam. Home counts down to it. The exams you make here cost points and do not use it, and you can take them on any day. The daily goal is how many questions to study each day. Exam answers and flashcards you mark both count. You can leave both off, and nothing locks.',
  },
  {
    q: 'What are question templates?',
    a: 'They are practice questions that come with the app, grouped by subject for your level. Open a topic, tap Import from templates, and pick the ones you want. To look through them first, go to Settings → From Gradely → Question templates. Board exam students can pick LET, CSE, Nursing or CPA. Gradely wrote the questions. They are practice only, not actual exam questions, and Gradely is not affiliated with DepEd, CHED, PRC or CSC. Importing works without internet and sends nothing to us.',
  },
  {
    q: 'Do templates cost points?',
    a: 'No. Importing them, studying them with flashcards and editing them are free. Making an exam costs 0.25 points for each item, the same as for your own questions. A topic holds up to 100 questions, and an exam uses all of them.',
  },
  {
    q: 'How do I share a topic with another reviewee?',
    a: 'Open the topic, tap ⋮, then Export questions to Excel, and send the file in any app. The file holds the questions, answers and points, but not your name or your scores. The other person saves the file, creates a topic in the Reviewer, taps Import from Excel and picks it. It is free for both of you. You can share questions from templates with other reviewees. Share other questions only if you wrote them or have the right to. Questions already in the topic are skipped.',
  },
  {
    q: 'A template answer looks wrong. What do I do?',
    a: 'Check it against your book or notes, then fix it. Tap the question, change the answer and save. App updates never change questions you imported. An exam keeps the answers its topic had when you made it, so exams you already made, and their retakes, keep the old answer. Exams you make after your fix use the new one. To tell us about a mistake, email support@gradely.ph.',
  },
  {
    q: 'I deleted an imported question. Can I get it back?',
    a: 'Yes. Open the topic, tap ⋮, then Import questions from templates. Deleted questions can be ticked again. They come back as they came with the app, without your changes.',
  },
  {
    q: 'What happens if I change my education level?',
    a: 'The templates change to the ones for your new level. Your topics, questions, exams and progress stay, including questions you imported before. Changing it costs 50 points, and the points are not given back. Restoring a backup does not change your level.',
  },
  {
    q: 'Does the Reviewer work without internet?',
    a: withEarnLine(
      'Most of it does. Your topics, questions, flashcards and exams you already made work without internet. You need internet to log in, to make or retake an exam, to buy or send points, and to restore a backup on a new phone. A backup made offline waits on your phone and goes to Google Drive or iCloud Drive when you are back online.',
      'Watching an ad for points needs internet too.',
      isEarnOn,
    ),
  },
  {
    q: 'What happens if I lose my phone?',
    a: 'Your account and points are safe on our server. Log in on a new phone to use them again. Your topics, questions and exams were only on the old phone, and we have no copy. If you had a backup in Google Drive or iCloud Drive, restore it on the new phone. If not, they are gone. Make a backup today in Settings → Your data → Backup and restore.',
  },
  {
    q: 'How do I move my topics to a new phone?',
    a: 'On the old phone, go to Settings → Your data → Backup and restore and tap Back up now. Turn on Google Drive (Android) or iCloud Drive (iPhone) so the backup goes there. On the new phone, log in with the same account, open Backup and restore and tap Restore from Drive or Restore from iCloud. You can also tap Restore file and pick a backup file. Restoring replaces what is on the phone, so you type RESTORE to confirm. A backup opens only in the account that made it.',
  },
  {
    q: 'Can I use Google and Apple on the same account?',
    a: 'Yes. Go to Settings → Profile, find Connected sign-ins and tap Link beside Apple or Google. After that, Continue with Google or Continue with Apple opens this account, on iPhone or Android. You need internet to link. Your password, if you have one, keeps working, and your points and topics do not change. You can link one Google account and one Apple Account, and you cannot unlink them in the app. If that Google account or Apple Account already has its own Gradely Reviewer account, the two cannot be merged. If the other account is empty, with no points used, nothing bought and setup never finished, the app offers to delete it and link for you. If it is not empty, log in to it, delete it in Settings → Profile → Delete my account, then link again. Deleting is permanent.',
  },
];

const points = (isEarnOn: boolean): FaqEntry[] => [
  {
    q: 'Do points expire?',
    a: withEarnLine(
      'No. Points do not expire. They have no cash value: you cannot sell them or change them into money. There is no subscription. You pay for exams with points, and writing topics and questions and studying with flashcards cost nothing.',
      'Points from ads do not expire either.',
      isEarnOn,
    ),
  },
  {
    q: 'Can I send points to a friend?',
    a: "Yes, when sending is on in the app. You can send points you bought and have not used. Go to Points → Send points, type your friend's User ID and the number of points. Your friend finds their User ID in Settings → Profile. The app shows their first name and last initial before you confirm, so check it is the right person. A send cannot be undone, except by a store refund. You can check User IDs and send at most 60 times a day in total.",
  },
  ...(isEarnOn
    ? [
        {
          q: "Why can't I send points I earned?",
          a: "Points from ads stay with you. You can use them for exams, but you cannot send them, sell them or change them into money. Google's rules for these ads say rewards must stay with the person who earned them. Points we give you, for example to fix a problem, cannot be sent either. Only points you bought can be sent.",
        },
      ]
    : []),
  {
    q: 'What happens if a store refunds my points?',
    a: "Google Play or the App Store decides refunds, not us. If a store refunds a pack, we take that pack's points back. If you sent some of them to a friend, we take those from your friend. Your balance can go below zero, and then you cannot make new exams or send points until it is above zero. The next points you get fill the gap first. A balance below zero is never money you owe.",
  },
];

const privacy = (isEarnOn: boolean): FaqEntry[] => [
  {
    q: 'Where is my data stored?',
    a: 'Your topics, questions, exams, answers, scores, profile photo and reminder settings are on your phone only. Your account is on our server: your email, name, User ID, city, birth month and year, how you log in, and your points. Our server is in Singapore. We keep no copy of your topics, so keep a backup.',
  },
  {
    q: 'Why does the app ask for my birth month and year?',
    a: withEarnLine(
      'We use them to check that you are old enough, to know if a parent or guardian must agree, and to set up the right buying steps. We keep only the month and year, never the day. If you are 11 or 12, we also keep that you ticked the parent box, and when. All of it is erased when you delete your account. If you gave the wrong month or year, email support@gradely.ph.',
      'It also sets which ads you see.',
      isEarnOn,
    ),
  },
  {
    q: 'What leaves my phone?',
    a: withEarnLine(
      'Only what you choose to send, plus the normal connections the app needs. Your topics leave the phone when you back them up to Google Drive or iCloud Drive (each backup is locked to your account) or when you export a topic to Excel and share it. When you make or retake an exam, only its name and number of items go to our server, for your points history. When you send feedback, we get your message, any screenshot, and your name, email, User ID, points, city, app version and phone model, by email to our support inbox. Your questions, answers and scores stay on the phone unless you put them in feedback. The app has no analytics and does not track you across other apps or websites.',
      "When you tap Watch an ad, Google receives your phone's IP address, a device ID used by its ad system, and which ad was shown. It never receives your topics, name, email or account. The ads are not based on your interests. If you are under 13, the ad is marked as made for children.",
      isEarnOn,
    ),
  },
  {
    q: 'Can I delete my account?',
    a: 'Yes. Go to Settings → Profile → Delete my account. It is permanent. It erases your name, email, User ID, city, birth month and year, points, points history and purchase records. Points you hold are lost and not refunded. Your backups can never be opened again. The app erases your topics and exams from that phone. Points you already sent stay with the people you sent them to.',
  },
];

const termsInShort = (isEarnOn: boolean): FaqEntry[] => [
  {
    q: 'Who is the Reviewer for?',
    a: 'Students and people reviewing for exams, aged 11 and up. When you make an account, you give your birth month and year. If you are 11 or 12, a parent or guardian must agree, and you tick a box to say they do. You are still a minor in the Philippines until 18, so read the terms and privacy policy with a parent or guardian, and ask them before you buy points. The Reviewer is an independent app. It is not made or endorsed by any government agency, exam body or school. Its question templates are practice questions written by Gradely, not actual exam questions. You can write or import your own too. It cannot promise you a pass or any score.',
  },
  {
    q: 'What is different if I am under 13?',
    a: withEarnLine(
      'Before you buy points, the app asks you to ask a parent or guardian first. Everything else works the same, including sending and receiving points.',
      "If you watch ads, they are marked as made for children, and we ask Google for ads that are fine for children and families or, on iPhone, for most ages with a parent's guidance.",
      isEarnOn,
    ),
  },
  {
    q: 'What am I responsible for?',
    a: 'Keep your password, or your Google account or Apple Account, to yourself. You are responsible for what happens under your account. Back up your topics, because we cannot see or recover them. Write, import and share only questions you have the right to use. Check the answer keys, including in imported templates, because scores come from the answers saved on your phone.',
  },
  {
    q: 'What can I not do?',
    a: "Do not use the Reviewer for anything unlawful. Do not get into another person's account or use someone's phone without their agreement. Do not guess or collect other people's User IDs. Do not use bots, scripts, emulators or several accounts to get, move or use points. Do not buy points, send them, then ask for a refund to get points for free. Do not copy, resell or take apart the app. Do not interfere with the service. Read the full terms and privacy policy from the rows under THE LEGAL BITS.",
  },
];

/** The sections in the order the screen draws them. The legal rows come after them. */
export function buildFaqSections(isEarnOn: boolean): FaqSection[] {
  return [
    { label: 'HOW IT WORKS', entries: howItWorks(isEarnOn) },
    { label: 'POINTS', entries: points(isEarnOn) },
    { label: 'PRIVACY', entries: privacy(isEarnOn) },
    { label: 'TERMS IN SHORT', entries: termsInShort(isEarnOn) },
  ];
}
