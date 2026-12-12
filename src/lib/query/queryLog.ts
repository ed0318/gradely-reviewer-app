/** Dev-only `[query]` lines, in gradely-app's wording. Nothing outside `__DEV__`, read on each call so a release build prints nothing. */
export function logQuery(line: () => string): void {
  if (typeof __DEV__ !== 'undefined' && __DEV__) console.log(`[query] ${line()}`);
}

/** A failed read, dev-only like `logQuery` (the rule in src/api/requestLog.ts). `label` is the described key, never the raw one. */
export function warnQueryFailed(label: () => string, failure: unknown): void {
  if (typeof __DEV__ !== 'undefined' && __DEV__) console.warn(`[query] ${label()} failed`, failure);
}
