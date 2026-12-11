/** Dev-only `[query]` lines, in gradely-app's wording. Nothing outside `__DEV__`, read on each call so a release build prints nothing. */
export function logQuery(line: () => string): void {
  if (typeof __DEV__ !== 'undefined' && __DEV__) console.log(`[query] ${line()}`);
}
