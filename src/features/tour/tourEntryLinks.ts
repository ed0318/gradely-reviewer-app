import type { StepHint, StepPlace, TargetId, TourStep } from './steps';

/** The links every step shares: the way there, and Back (D16). Hint text is the Show me hints table in the spec. */
export type EntryTarget = 'tab.home' | 'tab.topics' | 'tab.exams' | 'tab.progress' | 'tab.points' | 'header.account' | 'nav.back';

export const ENTRY_LINKS: Record<EntryTarget, StepHint> = {
  'tab.home': { title: 'Tap Home', body: 'This step starts on Home.' },
  'tab.topics': { title: 'Tap Topics', body: 'Your topics and their questions are here.' },
  'tab.exams': { title: 'Tap Exams', body: 'Your exams are on this tab.' },
  'tab.progress': { title: 'Tap Progress', body: 'Your weak spots are on this tab.' },
  'tab.points': { title: 'Tap Points', body: 'Buy and send points from this tab.' },
  'header.account': { title: 'Tap your photo', body: 'Your photo or initials, top right, opens Settings.' },
  'nav.back': { title: 'Tap Back', body: 'Go back first. The tour picks up from there.' },
};

const TAB_BY_ROUTE: Record<string, EntryTarget> = {
  index: 'tab.home',
  topics: 'tab.topics',
  exams: 'tab.exams',
  progress: 'tab.progress',
  points: 'tab.points',
};

const WAY_THERE: Record<StepPlace, EntryTarget> = {
  '/': 'tab.home',
  '/topics': 'tab.topics',
  '/exams': 'tab.exams',
  '/progress': 'tab.progress',
  '/points': 'tab.points',
  '/settings': 'header.account',
};

/** The tab bar item for a tab route name ('index' is Home). */
export function tabTargetId(routeName: string): TargetId {
  return TAB_BY_ROUTE[routeName] ?? 'tab.home';
}

/** What to tap to get to a step's screen from a tab: its tab, or the picture for Settings. */
export const wayThere = (step: TourStep): EntryTarget => WAY_THERE[step.place];
