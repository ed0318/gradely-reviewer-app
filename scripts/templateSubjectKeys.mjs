// Shared by lint-template-content.mjs and refile-legacy-templates.mjs: the subject lists and the subject-key rule of
// src/features/templates (levelSubjects.ts and subjectKeys.ts), read from the source so the scripts cannot drift from the app.
// A vitest (templateSubjectKeys.test.ts) holds this file and subjectKeys.ts to the same keys.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const LEVEL_SUBJECTS_FILE = join(ROOT, 'src', 'features', 'templates', 'levelSubjects.ts');

export const LEVEL_PREFIX = { elementary: 'el-', high_school: 'hs-', college: 'co-', board_exam: 'bd-' };

/** The quoted strings of a piece of TypeScript. */
const readQuotedStrings = (source) => [...source.matchAll(/'([^']+)'/g)].map((match) => match[1]);

/** The text between the first line that starts with `marker` and the next line that is `};`. */
function readBlock(source, marker) {
  const start = source.indexOf(marker);
  if (start === -1) throw new Error(`levelSubjects.ts has no ${marker}`);
  const end = source.indexOf('\n};', start);
  return source.slice(start, end);
}

/**
 * `{ elementary: ['Filipino', ...], ..., board_exam: { let: [{ name, slug? }, ...], ... } }`: the school levels' names,
 * and each board's subjects with their optional short key slug.
 */
export function readLevelSubjects() {
  const source = readFileSync(LEVEL_SUBJECTS_FILE, 'utf8');
  const levels = Object.fromEntries(
    [...readBlock(source, 'export const LEVEL_SUBJECTS').matchAll(/^ {2}(\w+): \[([^\]]*)\]/gm)].map((match) => [match[1], readQuotedStrings(match[2])]),
  );
  const boardBlock = readBlock(source, 'export const BOARD_SUBJECTS');
  const boards = {};
  // Each board starts at "  <key>: [" and runs to the next one; its subjects are { name: '...' } or { name: '...', slug: '...' }.
  const starts = [...boardBlock.matchAll(/^ {2}(\w+): \[/gm)];
  starts.forEach((match, index) => {
    const body = boardBlock.slice(match.index, starts[index + 1]?.index ?? boardBlock.length);
    boards[match[1]] = [...body.matchAll(/\{ name: '([^']+)'(?:, slug: '([^']+)')? \}/g)].map((entry) => ({ name: entry[1], slug: entry[2] ?? null }));
  });
  return { ...levels, board_exam: boards };
}

/** Keep in step with src/features/templates/subjectKeys.ts. */
export function toSubjectKey(levelSubjects, level, subject, board) {
  const shortSlug = level === 'board_exam' && board ? levelSubjects.board_exam[board]?.find((entry) => entry.name === subject)?.slug : null;
  const slug = shortSlug ?? subject.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return `${LEVEL_PREFIX[level]}${level === 'board_exam' && board ? `${board}-` : ''}${slug}`;
}

/** The subject names a template of this level (and board) may use. */
export function listSubjectNames(levelSubjects, level, board) {
  if (level === 'board_exam') return (levelSubjects.board_exam[board] ?? []).map((entry) => entry.name);
  return levelSubjects[level] ?? [];
}
