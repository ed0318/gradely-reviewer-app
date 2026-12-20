import { listSubjectDefinitions } from './levelSubjects';
import { findTemplateLevel } from './templateIds';
import type { BoardExam, Template, TemplateLevel, TemplateSubject } from './templateTypes';

/**
 * The bundled question templates, read by level, subject or id. The content is JSON in the app, so every read works
 * offline and cannot fail to load. A level's file is read the first time that level is asked for and kept: the app
 * never pays for the other three. A set's level comes from its id (and a subject's from its key) alone
 * (`templateIds.ts`), so a read by id or key loads one file too.
 */

/**
 * The JSON files are written to the `Template` shape by the content build; the cast says only what the loader cannot
 * infer. Each is required on first use, not imported at the top, so opening the app parses none of them.
 */
function loadTemplatesOfLevel(level: TemplateLevel): readonly Template[] {
  switch (level) {
    case 'elementary':
      return require('./content/elementary.json') as Template[];
    case 'high_school':
      return require('./content/high_school.json') as Template[];
    case 'college':
      return require('./content/college.json') as Template[];
    case 'board_exam':
      return require('./content/board_exam.json') as Template[];
  }
}

type LevelIndex = {
  templates: readonly Template[];
  byId: ReadonlyMap<string, Template>;
};

const indexByLevel = new Map<TemplateLevel, LevelIndex>();

function readLevelIndex(level: TemplateLevel): LevelIndex {
  const held = indexByLevel.get(level);
  if (held) return held;
  const templates = loadTemplatesOfLevel(level);
  const index: LevelIndex = { templates, byId: new Map(templates.map((template) => [template.id, template])) };
  indexByLevel.set(level, index);
  return index;
}

/** Every bundled set of a level, whole. For the content checks. */
export function listTemplatesOfLevel(level: TemplateLevel): readonly Template[] {
  return readLevelIndex(level).templates;
}

/**
 * The subjects of this level (and board) that have questions, in the catalogue's order (gradely-app's subjects, then a
 * board's own), each with how many sets and questions it holds. A subject with no set is left out. A board is read only
 * for Board exam: a school level ignores it, and Board exam with no board has none.
 */
export function listSubjectsWithTemplates(level: TemplateLevel, board: BoardExam | null): TemplateSubject[] {
  const own = readLevelIndex(level).templates.filter((template) => level !== 'board_exam' || template.board === board);
  const subjects: TemplateSubject[] = [];
  for (const { name } of listSubjectDefinitions(level, level === 'board_exam' ? board : null)) {
    const sets = own.filter((template) => template.subject === name);
    if (sets.length === 0) continue;
    subjects.push({
      subjectKey: sets[0].subjectKey,
      subject: name,
      setCount: sets.length,
      questionCount: sets.reduce((total, template) => total + template.items.length, 0),
    });
  }
  return subjects;
}

/** One subject's sets by their `order`, or null for a key the app does not have (a link from an older build, or a subject an update removed). */
export function findSubjectTemplates(subjectKey: string): { subject: string; templates: readonly Template[] } | null {
  const level = findTemplateLevel(subjectKey);
  if (!level) return null;
  const templates = readLevelIndex(level)
    .templates.filter((template) => template.subjectKey === subjectKey)
    .sort((first, second) => first.order - second.order);
  return templates.length === 0 ? null : { subject: templates[0].subject, templates };
}

/** One set with its questions, or null for an id the app does not have (an old 60-item id, or one a later update removed). */
export function findTemplate(templateId: string): Template | null {
  const level = findTemplateLevel(templateId);
  return level ? (readLevelIndex(level).byId.get(templateId) ?? null) : null;
}
