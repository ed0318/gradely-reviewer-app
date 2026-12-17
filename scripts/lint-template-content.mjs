#!/usr/bin/env node
// Dev-time lint for the bundled topic templates (spec D-C6, step 3). Not part of the app or the package scripts.
// Usage: node scripts/lint-template-content.mjs
// Checks every src/features/templates/content/*.json and exits 1 with a list of problems if any are found.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const CONTENT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'features', 'templates', 'content');
const MAX_QUESTION_LENGTH = 300;
const MAX_CHOICE_LENGTH = 120;
const CHOICE_COUNT = 4;
const BANNED_PHRASES = [/\ball of the above\b/i, /\bnone of the above\b/i];
const ITEM_TYPES = new Set(['multiple', 'truefalse']);

const problems = [];
const report = (where, message) => problems.push(`${where}: ${message}`);

const normalize = (text) => text.toLowerCase().replace(/\s+/g, ' ').trim();
const hasBannedPhrase = (text) => BANNED_PHRASES.some((pattern) => pattern.test(text));

/** Question text (normalized) → the first place it was seen, across all files. */
const seenQuestions = new Map();
const seenTemplateIds = new Map();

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

function lintTemplate(file, template, index) {
  const where = `${file} template ${template?.id ?? index + 1}`;
  if (typeof template?.id !== 'string' || template.id === '') {
    report(where, 'id is missing');
    return;
  }
  const firstSeen = seenTemplateIds.get(template.id);
  if (firstSeen) report(where, `duplicates the template id in ${firstSeen}`);
  else seenTemplateIds.set(template.id, file);
  for (const field of ['level', 'subject', 'title']) {
    if (typeof template[field] !== 'string' || template[field] === '') report(where, `${field} is missing`);
  }
  if (!Number.isInteger(template.version) || template.version < 1) report(where, 'version must be a positive integer');
  if (!Array.isArray(template.items) || template.items.length === 0) {
    report(where, 'items is missing or empty');
    return;
  }
  template.items.forEach((item, itemIndex) => lintItem(file, template, item, itemIndex));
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

if (problems.length > 0) {
  console.error(`Template content lint: ${problems.length} problem(s)\n`);
  for (const problem of problems) console.error(`- ${problem}`);
  process.exit(1);
}
console.log(`Template content lint: ${files.length} file(s), ${seenQuestions.size} question(s), no problems.`);
