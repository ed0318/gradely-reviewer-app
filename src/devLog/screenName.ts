/**
 * Dev-only: the readable name of the open screen, from expo-router's segments
 * (`['topic', '[id]']`) and pathname (`/topic/9f3c...`). The segments already hold
 * a placeholder where the route has an id, so a name never carries one:
 *
 *   `Topic › :id`, `Exams › New exam`
 *
 * A route not in the table shows its path, with anything that is not a plain
 * word masked as `:id`. The query string, the params and the pathname's own
 * values are never read into a known screen's name.
 */

const SCREEN_NAMES: Record<string, string> = {
  '': 'Home',
  topics: 'Topics',
  exams: 'Exams',
  progress: 'Progress',
  points: 'Points',
  'sign-in': 'Sign in',
  'forgot-password': 'Forgot password',
  'reset-password': 'Reset password',
  onboarding: 'Setup',
  handover: 'Hand-over',
  settings: 'Settings',
  'settings/profile': 'Settings › Profile',
  'settings/backup': 'Settings › Backup',
  'settings/data-summary': 'Settings › Data summary',
  'settings/whats-new': 'Settings › What\'s new',
  'settings/help': 'Settings › Fix a problem',
  'settings/faq': 'Settings › FAQ',
  'settings/feedback': 'Settings › Feedback',
  'topic/[id]': 'Topic › :id',
  'topic/[id]/import': 'Topic › :id › Import',
  'topic/[id]/flashcards': 'Topic › :id › Flashcards',
  'question/[id]': 'Question › :id',
  'exams/[id]': 'Exams › :id',
  'exam/new': 'Exams › New exam',
  'exam/[id]/take': 'Exam › :id › Take',
  'exam/[id]/results': 'Exam › :id › Results',
  'points/buy': 'Points › Buy',
  'points/earn': 'Points › Earn',
  'points/history': 'Points › History',
  'points/send': 'Points › Send',
};

const isGroup = (segment: string) => segment.startsWith('(') && segment.endsWith(')');
/** A plain word of the route's own (`points`, `sign-in`); a placeholder or a value is not one. */
const isPlainWord = (segment: string) => /^[a-z][a-z-]{0,30}$/.test(segment);

/** The route's own segments: groups like `(tabs)` and a trailing `index` are not part of what the person sees. */
function dropGroupsAndIndex(segments: readonly string[]): string[] {
  const own = segments.filter((segment) => !isGroup(segment));
  return own[own.length - 1] === 'index' ? own.slice(0, -1) : own;
}

function describeUnknownRoute(parts: readonly string[]): string {
  return `/${parts.map((part) => (isPlainWord(part) ? part : ':id')).join('/')}`;
}

export function describeScreen(segments: readonly string[], pathname: string): string {
  if (segments.length === 0) {
    // The router has not said which route yet: only the pathname is left, and only its plain words are shown.
    const parts = pathname.split('?')[0].split('/').filter(Boolean);
    return parts.length === 0 ? SCREEN_NAMES[''] : describeUnknownRoute(parts);
  }
  const own = dropGroupsAndIndex(segments);
  return SCREEN_NAMES[own.join('/')] ?? (own.length > 0 ? describeUnknownRoute(own) : SCREEN_NAMES['']);
}
