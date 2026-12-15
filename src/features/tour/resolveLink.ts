import { ENTRY_LINKS, wayThere, type EntryTarget } from './tourEntryLinks';
import type { LinkScreen, StepHint, TargetId, TourLink, TourStep } from './steps';
import { isTabPath } from './tourScreens';

/** What to light now: a step's own link, or the way there or Back. */
export type LitLink = Pick<TourLink, 'target' | 'hint' | 'fallback'>;

const TOPIC_PAGE = /^\/topic\/[^/]+$/;
const EXAM_DETAIL_PAGE = /^\/exams\/[^/]+$/;
const QUESTION_PAGE = /^\/question\/[^/]+$/;
const RESULTS_PAGE = /^\/exam\/[^/]+\/results$/;

/** Which screen a pathname is, among the ones a link can sit on. Null for any other screen. */
export function linkScreenOf(pathname: string): LinkScreen | null {
  if (isTabPath(pathname) || pathname === '/settings') return pathname as LinkScreen;
  if (TOPIC_PAGE.test(pathname)) return 'topic';
  if (EXAM_DETAIL_PAGE.test(pathname)) return 'examDetail';
  if (QUESTION_PAGE.test(pathname)) return 'question';
  if (RESULTS_PAGE.test(pathname)) return 'results';
  return null;
}

const entryLink = (target: EntryTarget): LitLink => ({ target, hint: ENTRY_LINKS[target] });

/**
 * Which control Show me lights for the screen in front (D16):
 *  1. the step's own link on this screen, the last one if several (its fallback is lit instead when
 *     the screen has nothing to open yet; the spotlight picks whichever is on screen),
 *  2. else, on a tab: the way there (the step's tab, or the picture for Settings),
 *  3. else Back.
 * `isFinal` is true only for the step's last link: tapping it puts the tour aside.
 */
export function resolveLink(step: TourStep, pathname: string): { link: LitLink; isFinal: boolean } {
  const screen = linkScreenOf(pathname);
  const own = screen ? step.links.filter((link) => link.on === screen) : [];
  const ownLast = own[own.length - 1];
  if (ownLast) return { link: ownLast, isFinal: ownLast === step.links[step.links.length - 1] };
  if (isTabPath(pathname)) return { link: entryLink(wayThere(step)), isFinal: false };
  return { link: entryLink('nav.back'), isFinal: false };
}

/** Every target the resolved link may be lit on: its own, then its fallback. */
export function wantedTargets(link: LitLink): TargetId[] {
  return link.fallback ? [link.target, link.fallback.target] : [link.target];
}

/** What the bubble says for a given lit target, which is the fallback's hint when the fallback is what is on screen. */
export function hintFor(link: LitLink, target: TargetId): StepHint {
  return link.fallback && link.fallback.target === target ? link.fallback.hint : link.hint;
}
