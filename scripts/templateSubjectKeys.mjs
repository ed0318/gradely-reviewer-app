// Shared by lint-template-content.mjs and refile-legacy-templates.mjs: the subject lists and the subject-key rule of
// src/features/templates (levelSubjects.ts and subjectKeys.ts), read from the source so the scripts cannot drift from the app.
// A vitest (templateSubjectKeysScript.test.ts) holds this file and the app modules (subjectKeys.ts, gradeSubjects.ts, gradeRanges.ts) to the same answers.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const LEVEL_SUBJECTS_FILE = join(ROOT, 'src', 'features', 'templates', 'levelSubjects.ts');
const GRADE_SUBJECTS_FILE = join(ROOT, 'src', 'features', 'templates', 'gradeSubjects.ts');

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

/**
 * `{ levelGrades: { elementary: [1..6], ... }, gradeSubjects: { 1: ['Language', ...], ..., 12: [] } }`, read from
 * gradeSubjects.ts by its shape: one `  <key>: [...],` line per level in LEVEL_GRADES and per grade in GRADE_SUBJECTS.
 */
export function readGradeSubjects() {
  const source = readFileSync(GRADE_SUBJECTS_FILE, 'utf8');
  const readLines = (marker) =>
    [...readBlock(source, marker).matchAll(/^ {2}(\w+): \[([^\]]*)\],?$/gm)].map((match) => [match[1], match[2]]);
  const levelGrades = Object.fromEntries(readLines('export const LEVEL_GRADES').map(([level, body]) => [level, [...body.matchAll(/\d+/g)].map((digits) => Number(digits[0]))]));
  const gradeSubjects = Object.fromEntries(readLines('export const GRADE_SUBJECTS').map(([grade, body]) => [Number(grade), readQuotedStrings(body)]));
  return { levelGrades, gradeSubjects };
}

/**
 * The range of the old text spans ('Grades 4 to 6') as `{ from, to }`, null for null. Keep in step with
 * src/features/templates/gradeRanges.ts. Text it does not know throws.
 */
export function parseGradeSpan(text) {
  if (text === null) return null;
  const match = /^Grades (\d{1,2}) to (\d{1,2})$/.exec(text);
  const from = match ? Number(match[1]) : 0;
  const to = match ? Number(match[2]) : 0;
  if (from < 1 || to > 12 || from > to) throw new RangeError(`Not a grade span: "${text}"`);
  return { from, to };
}
