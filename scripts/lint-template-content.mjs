#!/usr/bin/env node
// Dev-time lint for the bundled topic templates (spec D-C6, step 3). Not part of the app or the package scripts.
// Usage: node scripts/lint-template-content.mjs
// Checks every src/features/templates/content/*.json (arrays of topic templates) and exits 1 with a list of problems if any are found.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LEVEL_PREFIX, listSubjectNames, readGradeSubjects, readLevelSubjects, toSubjectKey as toKey } from './templateSubjectKeys.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CONTENT_DIR = join(ROOT, 'src', 'features', 'templates', 'content');
const LEGACY_IDS_FILE = join(ROOT, 'src', 'features', 'templates', 'legacyTemplateIds.ts');
const MIN_ITEMS_PER_TOPIC = 15;
const MAX_ITEMS_PER_TOPIC = 30;
// Item ids are '<topic id>-NNNN' and migration 007 caps topic_questions.template_item_id at 64 characters.
const MAX_TOPIC_ID_LENGTH = 59;
const MAX_QUESTION_LENGTH = 300;
const MAX_CHOICE_LENGTH = 120;
const CHOICE_COUNT = 4;
const BANNED_PHRASES = [/\ball of the above\b/i, /\bnone of the above\b/i];
const ITEM_TYPES = new Set(['multiple', 'truefalse']);
// A set made for one grade holds about 20 questions; outside 18 to 22 is a warning, not an error.
const GRADE_SET_WARN_BELOW = 18;
const GRADE_SET_WARN_ABOVE = 22;
// Junior High is Grades 7 to 10 and Senior High Grades 11 to 12: a high school range stays in one of them.
const HIGH_SCHOOL_STAGES = [[7, 10], [11, 12]];
// The spans that were there before grades, whose subjects are not all in GRADE_SUBJECTS for every grade they cover
// (Grades 11 and 12 do not both list them). Frozen: a new span never joins this list.
const LEGACY_SPAN_SUBJECTS = { '11-12': ['Earth and Life Science', 'Oral Communication', 'Personal Development', 'General Mathematics'] };
// A set id that ends in -g<grade> or -g<grade>-<n> is a set made for one grade.
const GRADE_SET_ID = /-g(\d+)(?:-(\d+))?$/;

const problems = [];
const report = (where, message) => problems.push(`${where}: ${message}`);
const warnings = [];
const warn = (where, message) => warnings.push(`${where}: ${message}`);

const normalize = (text) => text.toLowerCase().replace(/\s+/g, ' ').trim();
const hasBannedPhrase = (text) => BANNED_PHRASES.some((pattern) => pattern.test(text));

/** Question text (normalized) → the first place it was seen, across all files. */
const seenQuestions = new Map();
const seenTemplateIds = new Map();
/** `${subjectKey} ${order}` -> the first topic that took it. */
const seenTopicOrders = new Map();

/** The quoted strings of an exported TypeScript list, read from the source so the lint cannot drift from it. */
function readQuotedStrings(source) {
  return [...source.matchAll(/'([^']+)'/g)].map((match) => match[1]);
}

const LEGACY_IDS = new Set(readQuotedStrings(readFileSync(LEGACY_IDS_FILE, 'utf8').split('= [')[1] ?? ''));
// The subject lists and the key rule come from levelSubjects.ts (school levels and each board, with short slugs), through one shared reader.
const LEVEL_SUBJECTS = readLevelSubjects();
const toSubjectKey = (level, subject, board) => toKey(LEVEL_SUBJECTS, level, subject, board);
const BOARDS = new Set(Object.keys(LEVEL_SUBJECTS.board_exam));
// The grades of each school level and the subjects of each grade come from gradeSubjects.ts, through the same shared reader.
const { levelGrades: LEVEL_GRADES, gradeSubjects: GRADE_SUBJECTS } = readGradeSubjects();

function lintChoices(where, item) {
  if (item.answerIsTrue !== undefined) report(where, 'multiple choice must not have answerIsTrue');
  if (!Array.isArray(item.choices)) {
    report(where, 'multiple choice needs a choices array');
    return;
  }
  if (item.choices.length !== CHOICE_COUNT) report(where, `has ${item.choices.length} choices, needs ${CHOICE_COUNT}`);
  const correctCount = item.choices.filter((choice) => choice?.isCorrect === true).length;
  if (correctCount !== 1) report(where, `has ${correctCount} correct choices, needs exactly 1`);
  const texts = new Set();
  item.choices.forEach((choice, index) => {
    const at = `${where} choice ${index + 1}`;
    if (typeof choice?.text !== 'string' || choice.text.trim() === '') {
      report(at, 'text is missing or empty');
      return;
    }
    if (typeof choice.isCorrect !== 'boolean') report(at, 'isCorrect must be a boolean');
    if (choice.text.length > MAX_CHOICE_LENGTH) report(at, `is ${choice.text.length} chars, max ${MAX_CHOICE_LENGTH}`);
    if (hasBannedPhrase(choice.text)) report(at, 'uses "all of the above" or "none of the above"');
    // Case matters here: a capitalization item may offer choices that differ only in case.
    const key = choice.text.replace(/\s+/g, ' ').trim();
    if (texts.has(key)) report(at, `repeats the choice "${choice.text}"`);
    texts.add(key);
  });
}

function lintTrueFalse(where, item) {
  if (typeof item.answerIsTrue !== 'boolean') report(where, 'true/false needs a boolean answerIsTrue');
  if (item.choices !== undefined) report(where, 'true/false must not have choices');
}

function lintItem(file, template, item, index) {
  const where = `${file} ${item?.id ?? `${template.id} item ${index + 1}`}`;
  const expectedId = `${template.id}-${String(index + 1).padStart(4, '0')}`;
  if (item.id !== expectedId) report(where, `id should be ${expectedId} (ids are sequential from 0001)`);
  if (!ITEM_TYPES.has(item.type)) report(where, `unknown type "${item.type}"`);
  if (typeof item.competency !== 'string' || item.competency.trim() === '') report(where, 'competency is missing');
  if (typeof item.question !== 'string' || item.question.trim() === '') {
    report(where, 'question is missing');
  } else {
    if (item.question.length > MAX_QUESTION_LENGTH) report(where, `question is ${item.question.length} chars, max ${MAX_QUESTION_LENGTH}`);
    if (hasBannedPhrase(item.question)) report(where, 'uses "all of the above" or "none of the above"');
    const key = normalize(item.question);
    const firstSeen = seenQuestions.get(key);
    if (firstSeen) report(where, `duplicates the question of ${firstSeen}`);
    else seenQuestions.set(key, where);
  }
  if (item.type === 'multiple') lintChoices(where, item);
  if (item.type === 'truefalse') lintTrueFalse(where, item);
}

// Import skips a question the topic already holds, found by content (the app's `buildQuestionContentKey`: type, wording and, for multiple
// choice, the choice texts; trimmed, runs of white space as one space, case kept, choice order ignored). Two questions of one subject
// must not share a key, or one could never be imported beside the other.
const seenContent = new Map();
const normalizeText = (text) => String(text).normalize('NFC').trim().replace(/\s+/g, ' ');
function contentKey(item) {
  const choices = item.type === 'multiple' && Array.isArray(item.choices) ? item.choices.map((choice) => normalizeText(choice.text)).sort() : [];
  return JSON.stringify([item.type, normalizeText(item.question), choices]);
}
function lintDuplicateContent(file, template) {
  for (const item of template.items) {
    const key = `${template.subjectKey} ${contentKey(item)}`;
    const first = seenContent.get(key);
    if (first) report(`${file} ${item.id}`, `has the same content as ${first} in the same subject, so only one could be imported`);
    else seenContent.set(key, item.id);
  }
}

/** `grades`: a { from, to } range inside the level's grades for Elementary and High School, null for College and Board exam. */
function lintGrades(where, template) {
  const { grades, level } = template;
  const levelRange = LEVEL_GRADES[level];
  if (!levelRange || levelRange.length === 0) {
    if (grades !== null) report(where, `grades must be null for ${level}`);
    return;
  }
  const isWhole = (value) => Number.isInteger(value);
  if (grades === null || typeof grades !== 'object' || !isWhole(grades.from) || !isWhole(grades.to)) {
    report(where, `grades must be { from, to } with whole numbers for ${level}`);
    return;
  }
  const { from, to } = grades;
  if (from > to) report(where, `grades from ${from} is after to ${to}`);
  if (!levelRange.includes(from) || !levelRange.includes(to)) report(where, `grades ${from} to ${to} are not within ${level}'s grades ${levelRange[0]} to ${levelRange[levelRange.length - 1]}`);
  if (level === 'high_school' && !HIGH_SCHOOL_STAGES.some(([low, high]) => from >= low && to <= high)) report(where, `grades ${from} to ${to} cross Junior High (7 to 10) and Senior High (11 to 12)`);
  // The subject must be one the grade studies, except in the spans that existed before grades.
  const legacySubjects = LEGACY_SPAN_SUBJECTS[`${from}-${to}`] ?? [];
  if (!legacySubjects.includes(template.subject)) {
    for (let grade = from; grade <= to; grade += 1) {
      if (!(GRADE_SUBJECTS[grade] ?? []).includes(template.subject)) report(where, `subject "${template.subject}" is not studied in Grade ${grade} (GRADE_SUBJECTS)`);
    }
  }
}

/** A set made for one grade: its id is `<subjectKey>-g<grade>` (or `-g<grade>-<n>`, n from 2) and its order is grade x 10 + n. */
function lintGradeSetId(where, template) {
  const match = GRADE_SET_ID.exec(template.id);
  if (!match) return;
  const grade = Number(match[1]);
  const place = match[2] === undefined ? 1 : Number(match[2]);
  const { grades } = template;
  if (match[2] !== undefined && place < 2) report(where, `id ends in -g${grade}-${match[2]}, the second set of a grade is -g${grade}-2`);
  if (match[2] !== undefined && String(place) !== match[2]) report(where, `id suffix -${match[2]} has a leading zero`);
  if (!grades || grades.from !== grade || grades.to !== grade) report(where, `id ends in -g${grade}, so grades must be { from: ${grade}, to: ${grade} }`);
  const expectedId = `${template.subjectKey}-g${grade}${place === 1 ? '' : `-${place}`}`;
  if (template.id !== expectedId) report(where, `a grade set id is ${expectedId}`);
  if (template.order !== grade * 10 + place) report(where, `a grade set's order is grade x 10 + n = ${grade * 10 + place}, not ${template.order}`);
  if (Array.isArray(template.items) && (template.items.length < GRADE_SET_WARN_BELOW || template.items.length > GRADE_SET_WARN_ABOVE)) {
    warn(where, `has ${template.items.length} items, a grade set holds about 20 (${GRADE_SET_WARN_BELOW} to ${GRADE_SET_WARN_ABOVE})`);
  }
}

function lintTemplate(file, template, index) {
  const where = `${file} template ${template?.id ?? index + 1}`;
  if (typeof template?.id !== 'string' || template.id === '') {
    report(where, 'id is missing');
    return;
  }
  const firstSeen = seenTemplateIds.get(template.id);
  if (firstSeen) report(where, `duplicates the template id in ${firstSeen}`);
  else seenTemplateIds.set(template.id, file);
  for (const field of ['level', 'subject', 'subjectKey', 'title']) {
    if (typeof template[field] !== 'string' || template[field] === '') report(where, `${field} is missing`);
  }
  if (template.id.length > MAX_TOPIC_ID_LENGTH) report(where, `id is ${template.id.length} chars, max ${MAX_TOPIC_ID_LENGTH} (item ids add -NNNN, and the database caps them at 64)`);
  if (LEGACY_IDS.has(template.id)) report(where, 'reuses the id of an old 60-item template (LEGACY_TEMPLATE_IDS)');
  if (!LEVEL_PREFIX[template.level]) {
    report(where, `unknown level "${template.level}"`);
  } else {
    if (template.level === 'board_exam' && !BOARDS.has(template.board)) report(where, `a board exam topic needs a board (${[...BOARDS].join(', ')}), not "${template.board}"`);
    else if (template.level !== 'board_exam' && template.board != null) report(where, `board must be null for ${template.level}`);
    if (!listSubjectNames(LEVEL_SUBJECTS, template.level, template.board).includes(template.subject)) {
      report(where, `subject "${template.subject}" is not in ${template.level === 'board_exam' ? `BOARD_SUBJECTS for ${template.board}` : `LEVEL_SUBJECTS for ${template.level}`}`);
    }
    const expectedKey = toSubjectKey(template.level, template.subject, template.board);
    if (template.subjectKey !== expectedKey) report(where, `subjectKey is ${template.subjectKey}, should be ${expectedKey}`);
    if (!template.id.startsWith(`${template.subjectKey}-`)) report(where, `id must start with ${template.subjectKey}-`);
  }
  if (!Number.isInteger(template.order) || template.order < 1) {
    report(where, 'order must be a positive integer');
  } else {
    const orderKey = `${template.subjectKey} ${template.order}`;
    const firstTopic = seenTopicOrders.get(orderKey);
    if (firstTopic) report(where, `order ${template.order} is also ${firstTopic}'s in the same subject`);
    else seenTopicOrders.set(orderKey, template.id);
  }
  lintGrades(where, template);
  lintGradeSetId(where, template);
  if (!Number.isInteger(template.version) || template.version < 1) report(where, 'version must be a positive integer');
  if (!Array.isArray(template.items) || template.items.length === 0) {
    report(where, 'items is missing or empty');
    return;
  }
  if (template.items.length < MIN_ITEMS_PER_TOPIC || template.items.length > MAX_ITEMS_PER_TOPIC) {
    report(where, `has ${template.items.length} items, a topic needs ${MIN_ITEMS_PER_TOPIC} to ${MAX_ITEMS_PER_TOPIC}`);
  }
  template.items.forEach((item, itemIndex) => lintItem(file, template, item, itemIndex));
  lintDuplicateContent(file, template);
}

const files = readdirSync(CONTENT_DIR).filter((name) => name.endsWith('.json')).sort();
for (const file of files) {
  let templates;
  try {
    templates = JSON.parse(readFileSync(join(CONTENT_DIR, file), 'utf8'));
  } catch (error) {
    report(file, `is not valid JSON (${error.message})`);
    continue;
  }
  if (!Array.isArray(templates)) {
    report(file, 'must hold an array of templates');
    continue;
  }
  templates.forEach((template, index) => lintTemplate(file, template, index));
}

if (warnings.length > 0) {
  console.warn(`Template content lint: ${warnings.length} warning(s)\n`);
  for (const warning of warnings) console.warn(`- ${warning}`);
}
if (problems.length > 0) {
  console.error(`Template content lint: ${problems.length} problem(s)\n`);
  for (const problem of problems) console.error(`- ${problem}`);
  process.exit(1);
}
console.log(`Template content lint: ${files.length} file(s), ${seenTemplateIds.size} topic(s), ${seenQuestions.size} question(s), no problems.`);
