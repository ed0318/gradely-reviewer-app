import { router, type Href } from 'expo-router';
import { currentNoticeUrl, isTabNoticeUrl, POINTS_NOTICE_URL } from './noticeRoutes';

/** Screens opened from Points that Back returns to it: tapping a Points notice there goes back, never to a second Points. */
const SCREENS_ABOVE_POINTS: ReadonlySet<string> = new Set(['/points/history', '/points/buy']);

/**
 * Opens the screen a notice is about: a tab is switched to (never stacked on itself), any other screen is pushed,
 * except one that is already in front (`currentPathname`), so Points or History never appear twice. Points itself,
 * tapped while History or Buy is open over it, is returned to rather than pushed again. Never `dismissTo` from
 * Send or an exam: those block leaving.
 */
export function openNoticeRoute(storedUrl: string, currentPathname?: string): void {
  const url = currentNoticeUrl(storedUrl);
  if (url === currentPathname) return;
  if (url === POINTS_NOTICE_URL && currentPathname && SCREENS_ABOVE_POINTS.has(currentPathname)) router.dismissTo(url as Href);
  else if (isTabNoticeUrl(url)) router.navigate(url as Href);
  else router.push(url as Href);
}
