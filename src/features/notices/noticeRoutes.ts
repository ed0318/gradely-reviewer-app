/** The screen each notice opens when tapped, in the list and on the phone's own notification. */
export const HOME_NOTICE_URL = '/(tabs)';
export const POINTS_NOTICE_URL = '/points';
export const POINTS_HISTORY_NOTICE_URL = '/points/history';

/** The Points tab's long address, which low points rows logged before 13 Dec stored (and the same tab as '/points'). */
const LEGACY_POINTS_TAB_URL = '/(tabs)/points';

/** The route a stored row opens today: the Points tab's long address is read as '/points', so one tab has one address. */
export const currentNoticeUrl = (url: string): string => (url === LEGACY_POINTS_TAB_URL ? POINTS_NOTICE_URL : url);

export const examNoticeUrl = (attemptId: string): string => `/exam/${attemptId}/take`;

/** Tab routes (Points is one) are switched to (never stacked); every other route is pushed. */
export const isTabNoticeUrl = (url: string): boolean => url.startsWith('/(tabs)') || url === POINTS_NOTICE_URL;

/** The addresses `usePathname` reports while a tab is in front. Anything else is a screen above the tabs. */
const TAB_PATHS: ReadonlySet<string> = new Set(['/', '/topics', '/exams', '/progress', POINTS_NOTICE_URL]);

export const isTabPath = (pathname: string): boolean => TAB_PATHS.has(pathname);

/** Screens that block leaving (a send, an exam being taken, a backup or restore running), so a notice never takes the person out of them. */
export const isLeaveBlockedPath = (pathname: string): boolean =>
  pathname === '/points/send' || pathname === '/settings/backup' || /^\/exam\/[^/]+\/take$/.test(pathname);
