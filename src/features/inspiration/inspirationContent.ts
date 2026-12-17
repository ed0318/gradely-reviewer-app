import quotes from './content/quotes.json';
import type { InspirationEntry } from './inspirationTypes';

/**
 * Every bundled quote. `quotes.json` is written by `scripts/build-inspiration.mjs` from the copywriter's
 * `quotes.source.json`; bundled, so showing a quote can never fail or need the internet.
 */
export const INSPIRATION_ENTRIES: readonly InspirationEntry[] = quotes;
