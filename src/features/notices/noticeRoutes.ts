/** The screen each notice opens when tapped, in the list and on the phone's own notification. */
export const HOME_NOTICE_URL = '/(tabs)';
export const POINTS_NOTICE_URL = '/points';
export const POINTS_HISTORY_NOTICE_URL = '/points/history';

/** What rows logged before Points left the tab bar stored for low points. */
const LEGACY_POINTS_TAB_URL = '/(tabs)/points';

/** The route a stored row opens today: an old Points tab address means the Points screen. */
export const currentNoticeUrl = (url: string): string => (url === LEGACY_POINTS_TAB_URL ? POINTS_NOTICE_URL : url);

export const examNoticeUrl = (attemptId: string): string => `/exam/${attemptId}/take`;

/** Tab routes are switched to (never stacked); every other route is pushed. */
export const isTabNoticeUrl = (url: string): boolean => url.startsWith('/(tabs)');
