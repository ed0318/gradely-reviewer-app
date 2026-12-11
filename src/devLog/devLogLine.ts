/**
 * Dev-only: the one formatter and sink behind every line in the Metro terminal and
 * React Native DevTools' Console, so the three kinds look the same:
 *
 *   [screen] Points
 *   [action] Send › Check (5 points)
 *   [api] POST /points/transfers/preview 200 30ms · balance 568u
 *
 * Every entry point returns at once outside `__DEV__`, so a preview or production
 * build (and an OTA update) prints nothing.
 */

export type DevLogKind = 'screen' | 'action' | 'api';

type DevLogOptions = {
  /** Time taken, in milliseconds. Left out when a line has no duration. */
  ms?: number;
  /** What came of it, after the label. */
  detail?: string;
  /** Print the detail as `(detail)` instead of `· detail`, for a failure. */
  isDetailInParentheses?: boolean;
};

/** `__DEV__` is read on each call, not once at load, so a release build is a no-op however the module was loaded. */
export function isDevBuild(): boolean {
  return typeof __DEV__ !== 'undefined' && __DEV__;
}

/** The text of a line, with no check on the build. */
export function formatDevLine(kind: DevLogKind, label: string, options: DevLogOptions = {}): string {
  const elapsed = options.ms === undefined ? '' : ` ${Math.round(options.ms)}ms`;
  const detail = options.detail ? (options.isDetailInParentheses ? ` (${options.detail})` : ` · ${options.detail}`) : '';
  return `[${kind}] ${label}${elapsed}${detail}`;
}

/** Prints one line. Nothing outside `__DEV__`. */
export function printDevLine(kind: DevLogKind, label: string, options: DevLogOptions = {}): void {
  if (!isDevBuild()) return;
  console.log(formatDevLine(kind, label, options));
}
