#!/usr/bin/env node
// One-time dev script (spec D10, T8): re-files the 13 old 60-item templates into topic templates.
// Usage: node scripts/refile-legacy-templates.mjs
// Not in package.json "scripts" on purpose: a package.json change changes the OTA runtime fingerprint.
//
// Input : scripts/legacy-templates/*.json (a frozen copy of the content as shipped 18 Dec)
//         scripts/template-topic-map.json (competency tag -> topic id, title, order; from the copywriter)
// Output: src/features/templates/content/*.json (one array of topic templates per level)
//
// It fails loudly, and writes nothing, when:
//   - an item's competency tag is not in the map, or a tag is in the map twice or for no item;
//   - an item would land in zero or two topics, or a topic's count is not what the map says;
//   - a topic id is over 59 characters (item ids are '<topic id>-NNNN' and migration 007 caps them at 64);
//   - a subject key is not what toSubjectKey() gives (re-implemented here: keep it in step with subjectKeys.ts);
//   - an item's text, choices or answer differs from the old one (only its id may change).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const LEGACY_DIR = join(ROOT, 'scripts', 'legacy-templates');
const OUTPUT_DIR = join(ROOT, 'src', 'features', 'templates', 'content');
const MAP_FILE = join(ROOT, 'scripts', 'template-topic-map.json');

const TEMPLATE_VERSION = 1;
const MAX_TOPIC_ID_LENGTH = 59;
const MIN_ITEMS = 15;
const MAX_ITEMS = 30;
const LEVEL_PREFIX = { elementary: 'el-', high_school: 'hs-', college: 'co-', board_exam: 'bd-' };

const problems = [];
const fail = (message) => problems.push(message);

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

/** Keep in step with src/features/templates/subjectKeys.ts. */
function toSubjectKey(level, subject, board) {
  const slug = subject.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const boardPart = level === 'board_exam' && board ? `${board}-` : '';
  return `${LEVEL_PREFIX[level]}${boardPart}${slug}`;
}

const topicMap = readJson(MAP_FILE);
const legacyByFile = new Map();
const legacyById = new Map();
for (const file of new Set(topicMap.templates.map((entry) => entry.file))) {
  const templates = readJson(join(LEGACY_DIR, file));
  legacyByFile.set(file, templates);
  for (const template of templates) legacyById.set(template.id, template);
}

// 1. The map is well formed: each tag once, each topic id once, sizes and lengths in range.
const tagOwner = new Map();
const topicIds = new Set();
for (const entry of topicMap.templates) {
  if (!legacyById.has(entry.legacyId)) fail(`map names ${entry.legacyId}, which is not in ${entry.file}`);
  const expectedKey = toSubjectKey(entry.level, entry.subject, entry.board);
  if (entry.subjectKey !== expectedKey) fail(`${entry.legacyId}: map subjectKey ${entry.subjectKey} is not ${expectedKey}`);
  for (const topic of entry.topics) {
    if (topic.id.length > MAX_TOPIC_ID_LENGTH) fail(`${topic.id}: ${topic.id.length} characters, max ${MAX_TOPIC_ID_LENGTH}`);
    if (!topic.id.startsWith(`${entry.subjectKey}-`)) fail(`${topic.id}: must start with ${entry.subjectKey}-`);
    if (topicIds.has(topic.id)) fail(`${topic.id}: topic id is in the map twice`);
    topicIds.add(topic.id);
    for (const tag of topic.tags) {
      const key = `${entry.legacyId} ${tag}`;
      if (tagOwner.has(key)) fail(`${entry.legacyId}: tag ${tag} is in the map for both ${tagOwner.get(key)} and ${topic.id}`);
      tagOwner.set(key, topic.id);
    }
  }
}

// 2. Every item lands in exactly one topic; a tag the map does not know stops the run.
const topicsOut = [];
const usedKeys = new Set();
let itemsFiled = 0;
for (const entry of topicMap.templates) {
  const legacy = legacyById.get(entry.legacyId);
  if (!legacy) continue;
  const buckets = new Map(entry.topics.map((topic) => [topic.id, []]));
  for (const item of legacy.items) {
    const key = `${entry.legacyId} ${item.competency}`;
    const topicId = tagOwner.get(key);
    if (!topicId) {
      fail(`${item.id}: competency tag "${item.competency}" is not in the map`);
      continue;
    }
    usedKeys.add(key);
    buckets.get(topicId).push(item);
  }
  for (const topic of entry.topics) {
    const items = buckets.get(topic.id);
    if (items.length !== topic.itemCount) fail(`${topic.id}: ${items.length} items, the map says ${topic.itemCount}`);
    if (items.length < MIN_ITEMS || items.length > MAX_ITEMS) fail(`${topic.id}: ${items.length} items, needs ${MIN_ITEMS} to ${MAX_ITEMS}`);
    itemsFiled += items.length;
    topicsOut.push({
      file: entry.file,
      template: {
        id: topic.id,
        level: entry.level,
        board: entry.board,
        subject: entry.subject,
        subjectKey: entry.subjectKey,
        title: topic.title,
        order: topic.order,
        grades: topic.grades,
        version: TEMPLATE_VERSION,
        // Old file order, renumbered from 0001. Only the id changes: every other field is the old object's own.
        items: items.map((item, index) => ({ ...item, id: `${topic.id}-${String(index + 1).padStart(4, '0')}` })),
      },
      oldItems: items,
    });
  }
}
for (const [key, topicId] of tagOwner) if (!usedKeys.has(key)) fail(`map tag "${key}" (in ${topicId}) matches no item`);

const legacyItemTotal = [...legacyById.values()].reduce((sum, template) => sum + template.items.length, 0);
if (itemsFiled !== legacyItemTotal) fail(`filed ${itemsFiled} items but the old templates hold ${legacyItemTotal}`);

// 3. Word for word: everything but the id is deep-equal to the old item.
const withoutId = ({ id: _id, ...rest }) => JSON.stringify(rest);
for (const { template, oldItems } of topicsOut) {
  template.items.forEach((item, index) => {
    if (withoutId(item) !== withoutId(oldItems[index])) fail(`${item.id}: text, choices or answer differs from ${oldItems[index].id}`);
  });
}

if (problems.length > 0) {
  console.error(`Refile stopped, nothing written: ${problems.length} problem(s)\n`);
  for (const problem of problems) console.error(`- ${problem}`);
  process.exit(1);
}

// 4. Write one file per level, subjects in the map's order, topics by `order`.
mkdirSync(OUTPUT_DIR, { recursive: true });
for (const file of legacyByFile.keys()) {
  const templates = topicsOut.filter((entry) => entry.file === file).map((entry) => entry.template);
  writeFileSync(join(OUTPUT_DIR, file), `${JSON.stringify(templates, null, 1)}\n`);
  console.log(`${file}: ${templates.length} topics, ${templates.reduce((sum, template) => sum + template.items.length, 0)} items`);
}
console.log(`Refiled ${itemsFiled} items into ${topicsOut.length} topics.`);
