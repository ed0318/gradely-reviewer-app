import { router, type Href } from 'expo-router';
import { isTabNoticeUrl } from './noticeRoutes';

/** Opens the screen a notice is about: a tab is switched to (never stacked on itself), any other screen is pushed. */
export function openNoticeRoute(url: string): void {
  if (isTabNoticeUrl(url)) router.navigate(url as Href);
  else router.push(url as Href);
}
