import { formatPoints } from '@/lib/pointUnits';

/** The words of the level change. Strings live here, not in the screens. */
export const LEVEL_WORDS = {
  rowHint: (costUnits: number) => `Changing your level changes your templates. It costs ${formatPoints(costUnits)} points.`,
  rowNotLoaded: 'Connect to the internet to load your level',
  /** Setup level step, one line, no tick (reviewer-adults-only-legal 9.2): picking a level is the consent. Ed 21 Dec, lawyer-approved words. */
  setupConsent: 'We save this to your account to show you the right question templates. By picking one, you agree to that.',
  otherLabel: 'What are you reviewing for?',
  otherPlaceholder: 'e.g. Civil service, TESDA, driving',
  askTitle: (levelLabel: string) => `Change to ${levelLabel}?`,
  askBody: (costUnits: number) =>
    `This changes which templates you can import. Your topics, questions, exams and progress stay. It costs ${formatPoints(costUnits)} points.`,
  balanceAfter: (balanceAfterUnits: number) => `Balance after: ${formatPoints(balanceAfterUnits)} points`,
  pointsNotReturned: 'The points are not given back.',
  offline: 'You are offline. Connect to the internet to change your level.',
  failed: 'Your level was not changed. Try again.',
  /** No answer we can trust (a server error, an unreadable reply): points may have been taken, so it never says "not changed". */
  unconfirmed: 'We could not confirm the change. Check your connection and try again, or look at your level in a moment.',
  rowOffline: 'Connect to the internet to change your level',
  shortTitle: (shortByUnits: number) => `You need ${formatPoints(shortByUnits)} more points`,
  shortBody: (costUnits: number, balanceUnits: number | null) =>
    balanceUnits === null
      ? `Changing your level costs ${formatPoints(costUnits)} points.`
      : `Changing your level costs ${formatPoints(costUnits)} points. You have ${formatPoints(balanceUnits)}.`,
  buyPoints: 'Buy points',
  earnPoints: 'Earn points',
  shortNote: 'Your level stays the same until you have enough points.',
} as const;

/** The default price when the server has not said (50 points, as the API's `level_change_points`). */
export const DEFAULT_LEVEL_CHANGE_POINTS = 50;
