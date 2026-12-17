#!/usr/bin/env node
// Dev script, not part of the app and not in package.json "scripts" (a scripts change moves the OTA runtime fingerprint).
//
// Builds the daily inspiration's bundled quotes from the copywriter's list:
//   src/features/inspiration/content/quotes.source.json  [{ "text": "...", "author": null }]
// Validates every quote (not empty, at most 160 characters, no repeats) and writes quotes.json beside it.
//
// Run from the repo root:  node scripts/build-inspiration.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const CONTENT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'features', 'inspiration', 'content');
const MAX_QUOTE_LENGTH = 160;

function fail(message) {
  console.error(`build-inspiration: ${message}`);
  process.exit(1);
}

export function buildQuotes(sources) {
  if (!Array.isArray(sources) || sources.length === 0) fail('quotes.source.json must be a list with at least one quote');
  const seen = new Set();
  return sources.map((source, index) => {
    const text = typeof source.text === 'string' ? source.text.trim() : '';
    if (text === '') fail(`quote ${index + 1} is empty`);
    if (text.length > MAX_QUOTE_LENGTH) fail(`quote ${index + 1} is ${text.length} characters (the limit is ${MAX_QUOTE_LENGTH})`);
    if (seen.has(text)) fail(`quote ${index + 1} repeats an earlier one`);
    seen.add(text);
    return { id: `quote:${String(index + 1).padStart(3, '0')}`, text, author: typeof source.author === 'string' && source.author.trim() !== '' ? source.author.trim() : null };
  });
}

function main() {
  const quotes = buildQuotes(JSON.parse(readFileSync(join(CONTENT_DIR, 'quotes.source.json'), 'utf8')));
  writeFileSync(join(CONTENT_DIR, 'quotes.json'), `${JSON.stringify(quotes, null, 2)}\n`);
  console.log(`build-inspiration: ${quotes.length} quotes written.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
