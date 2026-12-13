/**
 * Settings → Help and feedback → Fix a problem: the common problems and what to try.
 *
 * Bundled text, so it opens with no signal. Written for a student with the app open, so it names the buttons as
 * the screens spell them (the app says "Log in", so these do too). Each block is a paragraph, or a run of numbered steps.
 */
export type HelpBlock = string | { steps: string[] };
export type HelpTopic = { id: string; title: string; body: HelpBlock[] };

export const HELP_TOPICS: readonly HelpTopic[] = [
  {
    id: 'log-in',
    title: "I can't log in",
    body: [
      'Use the way you signed up: email and password, Continue with Google or Continue with Apple.',
      'Check your email for typing mistakes. A password has at least 8 characters.',
      'Forgot it? On the log in screen, tap Forgot your password?. We email you a 6-digit code. Type it with a new password, then log in.',
      'No email? Look in your spam folder, then ask for a new code.',
      '"Too many tries"? Wait a minute and try again.',
      'Logging in needs internet. After you have logged in, the app opens without it.',
    ],
  },
  {
    id: 'points-missing',
    title: 'My points did not show up',
    body: [
      'If you paid, the points are on the way. The store and our server can take a minute. You will not be charged again.',
      {
        steps: [
          'Open Points → Buy points. If you see "Payment received", tap Check again.',
          'Close the app and open it again with internet on. The app checks for new purchases every time it opens.',
          'Still nothing after a few minutes? Do not buy again. Email us the receipt from Google Play or the App Store.',
        ],
      },
    ],
  },
  {
    id: 'charged-no-exam',
    title: 'I was charged but the exam did not start',
    body: [
      'Points come off when an exam is made. If the internet drops, the app saves your exam and makes it when you are back online. You will not be charged twice.',
      {
        steps: [
          'Open Exams. If the exam is there, tap it.',
          'If a message asks for internet, connect and tap Try again.',
          'Open Points → History to see what was charged.',
          'Points gone and no exam? Email us the exam name and the time.',
        ],
      },
    ],
  },
  {
    id: 'new-phone',
    title: 'Restore my topics on a new phone',
    body: [
      {
        steps: [
          'Log in with the same account that made the backup. A backup opens only in that account.',
          'Connect to the internet once, so the app can open the backup with your account.',
          'Go to Settings → Your data → Backup and restore.',
          'Tap Restore from Drive (Android) or Restore from iCloud (iPhone). Or tap Restore file and pick a backup file.',
          'Type RESTORE to confirm. Restoring replaces what is on the phone.',
        ],
      },
      '"Different account"? Log in as the account that made it.',
      '"Newer version"? Update the app, then restore again.',
      'No backup anywhere? We have no copy of your topics, so they cannot be recovered.',
    ],
  },
  {
    id: 'slow-or-full',
    title: 'The app is slow or my phone is full',
    body: [
      {
        steps: [
          'Close the app and open it again.',
          "Free space in your phone's storage settings. Photos, videos and apps you do not use take the most.",
          'Go to Settings → Your data → Backup and restore. Old backup files sit on the phone until you delete them. Delete the old ones once a backup is safe in Google Drive or iCloud Drive, or shared to another place. Deleting a backup file does not delete your topics.',
          'Update the app to the newest version.',
        ],
      },
      'Still slow? Email us your phone model.',
    ],
  },
  {
    id: 'update',
    title: 'The app asks me to update',
    body: [
      'Older versions stop working when something changes on our server. Your topics and exams stay on this phone.',
      { steps: ['Tap Update Gradely Reviewer.', 'Install the update from the store page.', 'Open the app again.'] },
      'No update shown? Open the store app and check its Updates list, then try again.',
    ],
  },
  {
    id: 'other-persons-topics',
    title: "Another person's topics are on this phone",
    body: [
      "One phone holds one person's topics. When you log in on a phone that holds another person's, the app asks first. Their topics are not erased without their code.",
      {
        steps: [
          'Type CONFIRM, then tap Send code. We email a 6-digit code to the owner. It lasts 15 minutes and works once.',
          'Ask the owner for the code. Type it in.',
          'Tap Save to keep a backup for them, then tap Erase and continue.',
        ],
      },
      "Cannot reach the owner? Tap Sign out. Their topics stay on the phone. If the phone is yours now, clear the app's data in your phone's settings, or delete and install the app again. That erases it without a code.",
      'Did we email you a code, and you do not know who asked? Do not share it. Your topics stay on the phone.',
    ],
  },
];
