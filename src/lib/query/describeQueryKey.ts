/** The key parts whose values are what a person typed; they never reach a log line. Same two names as `hideQueryValues` in src/api/requestLog.ts. */
const HIDDEN_KEY_PARTS = new Set(['search', 'email']);

/**
 * A query key (or prefix) as text for the dev log and warnings: JSON, with the
 * `search` and `email` values replaced by an ellipsis. Every `[query]` line and
 * `console.warn` names its query through this, never `JSON.stringify(key)`.
 */
export function describeQueryKey(key: unknown): string {
  return JSON.stringify(key, (name, value: unknown) => (HIDDEN_KEY_PARTS.has(name) ? '…' : value));
}
