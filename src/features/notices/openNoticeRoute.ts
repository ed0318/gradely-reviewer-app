import { router, type Href } from 'expo-router';
import { currentNoticeUrl, isLeaveBlockedPath, isTabNoticeUrl, isTabPath } from './noticeRoutes';

/**
 * Opens the screen a notice is about. A tab (Points included) is opened with `navigate` while a tab is in front, and
 * with `dismissTo` while a screen above the tabs is (a missing `currentPathname` counts as above them: the Notifications
 * list passes none): that pops back to the one (tabs) already underneath and selects the tab, where `navigate` would
 * stack a second (tabs). From a screen that blocks leaving (Send, an exam being taken, a backup or restore running) a tab URL
 * opens nothing: pushing it would stack a second (tabs) and a second notice host, and dismissing is blocked. The caller still
 * marks the notice read, and the person stays where they are.
 * Any other screen is pushed, except one already in front (`currentPathname`), so History never appears twice.
 */
export function openNoticeRoute(storedUrl: string, currentPathname?: string): void {
  const url = currentNoticeUrl(storedUrl);
  if (url === currentPathname) return;
  if (!isTabNoticeUrl(url)) router.push(url as Href);
  else if (currentPathname && isTabPath(currentPathname)) router.navigate(url as Href);
  else if (currentPathname && isLeaveBlockedPath(currentPathname)) return;
  else router.dismissTo(url as Href);
}
