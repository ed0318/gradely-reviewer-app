import { isDevBuild, printDevLine } from './devLogLine';
import { describeScreen } from './screenName';

/** The route last printed, so the router settling on the same one (it reports a route more than once at launch) prints once. */
let lastPrintedRoute: string | null = null;

/** Dev-only: `[screen] Points`, once each time the open route changes. Nothing outside `__DEV__`. */
export function logScreen(segments: readonly string[], pathname: string): void {
  if (!isDevBuild()) return;
  const name = describeScreen(segments, pathname);
  const route = `${pathname}|${name}`;
  if (route === lastPrintedRoute) return;
  lastPrintedRoute = route;
  printDevLine('screen', name);
}

/** For tests: the next route prints even if it is the one printed last. */
export function forgetPrintedScreen(): void {
  lastPrintedRoute = null;
}
