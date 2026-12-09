/** Tab screens, where the card sits above the tab bar. Pathnames as expo-router reports them (groups are left out). */
const TAB_PATHS: ReadonlySet<string> = new Set(['/', '/topics', '/exams', '/progress', '/points']);

export const isTabPath = (pathname: string): boolean => TAB_PATHS.has(pathname);

/** Screens the tour must never cover: they block going back, so a card over them could not be left. The tour keeps its state meanwhile. */
const EXAM_TAKE_PATH = /^\/exam\/[^/]+\/take$/;
const POINTS_SEND_PATH = '/points/send';

export const isTourHiddenOn = (pathname: string): boolean => EXAM_TAKE_PATH.test(pathname) || pathname === POINTS_SEND_PATH;
