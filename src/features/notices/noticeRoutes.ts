/** The screen each notice opens when tapped, in the list and on the phone's own notification. */
export const HOME_NOTICE_URL = '/(tabs)';
export const POINTS_TAB_NOTICE_URL = '/(tabs)/points';
export const POINTS_HISTORY_NOTICE_URL = '/points/history';

export const examNoticeUrl = (attemptId: string): string => `/exam/${attemptId}/take`;

/** Tab routes are switched to (never stacked); every other route is pushed. */
export const isTabNoticeUrl = (url: string): boolean => url.startsWith('/(tabs)');
