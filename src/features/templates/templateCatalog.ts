import type { EducationLevel } from '@/api/educationLevel';
import boardExam from './content/board_exam.json';
import college from './content/college.json';
import elementary from './content/elementary.json';
import highSchool from './content/high_school.json';
import { BOARD_EXAMS, LEVEL_SUBJECTS } from './levelSubjects';
import { toSubjectKey } from './subjectKeys';
import { findTemplateLevel } from './templateIds';
import type { BoardExam, SubjectSummary, Template, TemplateLevel, TemplateSummary } from './templateTypes';

/**
 * The bundled topic templates, read by level, subject or id. The content is JSON in the app, so every read works
 * offline and cannot fail to load. Only the template screens import this file; the rest of the app tells a topic
 * template's level from its id alone (`templateIds.ts`).
 */

// The JSON files are written to the `Template` shape by the content build; the cast says only what the importer cannot infer.
const TEMPLATES_BY_LEVEL: Record<TemplateLevel, readonly Template[]> = {
  elementary: elementary as unknown as Template[],
  high_school: highSchool as unknown as Template[],
  college: college as unknown as Template[],
  board_exam: boardExam as unknown as Template[],
};

/** The board a Board exam list shows when none is chosen: the one the filter starts on, and the one with content. */
const DEFAULT_BOARD: BoardExam = 'let';

type CatalogIndex = {
  byId: ReadonlyMap<string, Template>;
  topicsBySubjectKey: ReadonlyMap<string, readonly Template[]>;
};

let catalogIndex: CatalogIndex | null = null;

/** Built on first use, so opening the app costs nothing: only a template screen pays for it (spec C11, R7). */
function readCatalogIndex(): CatalogIndex {
  if (catalogIndex) return catalogIndex;
  const byId = new Map<string, Template>();
  const topicsBySubjectKey = new Map<string, Template[]>();
  for (const templates of Object.values(TEMPLATES_BY_LEVEL)) {
    for (const template of templates) {
      byId.set(template.id, template);
      const topics = topicsBySubjectKey.get(template.subjectKey) ?? [];
      topics.push(template);
      topicsBySubjectKey.set(template.subjectKey, topics);
    }
  }
  for (const topics of topicsBySubjectKey.values()) topics.sort((first, second) => first.order - second.order);
  catalogIndex = { byId, topicsBySubjectKey };
  return catalogIndex;
}

const toSummary = (template: Template): TemplateSummary => ({
  id: template.id,
  level: template.level,
  board: template.board,
  subject: template.subject,
  subjectKey: template.subjectKey,
  title: template.title,
  grades: template.grades,
  order: template.order,
  itemCount: template.items.length,
});

function toSubjectSummary(subjectKey: string, subject: string): SubjectSummary {
  const topics = readCatalogIndex().topicsBySubjectKey.get(subjectKey) ?? [];
  return { subjectKey, subject, topicCount: topics.length, itemCount: topics.reduce((sum, topic) => sum + topic.items.length, 0) };
}

/** Every bundled topic template of a level, whole. For the content checks. */
export function listTemplatesOfLevel(level: TemplateLevel): readonly Template[] {
  return TEMPLATES_BY_LEVEL[level];
}

/**
 * The subjects the list shows: the person's level only (Ed, 18 Dec), in gradely-app's order, each with how many topics
 * and questions the app holds for it (0 topics reads "Coming soon"). `other` has none. A Board exam list is the chosen
 * board's: LET when none is chosen, and none for a board whose questions are not written yet.
 */
export function listSubjectsForLevel(level: EducationLevel, board: BoardExam | null): SubjectSummary[] {
  if (level === 'other') return [];
  let boardOfList: BoardExam | null = null;
  if (level === 'board_exam') {
    boardOfList = board ?? DEFAULT_BOARD;
    if (BOARD_EXAMS.find((exam) => exam.key === boardOfList)?.isAvailable !== true) return [];
  }
  return LEVEL_SUBJECTS[level].map((subject) => toSubjectSummary(toSubjectKey(level, subject, boardOfList), subject));
}

/** One subject by its key, with or without topics; null for a key the app does not have. */
export function findSubject(subjectKey: string): SubjectSummary | null {
  const level = findTemplateLevel(subjectKey);
  if (!level) return null;
  const board = level === 'board_exam' ? DEFAULT_BOARD : null;
  const subject = LEVEL_SUBJECTS[level].find((name) => toSubjectKey(level, name, board) === subjectKey);
  return subject ? toSubjectSummary(subjectKey, subject) : null;
}

/** The topics of a subject in their order, without questions; empty for a key with none. */
export function listTopicsOfSubject(subjectKey: string): TemplateSummary[] {
  return (readCatalogIndex().topicsBySubjectKey.get(subjectKey) ?? []).map(toSummary);
}

/** One topic template with its questions, or null for an id the app does not have (an old 60-item id, or one a later update removed). */
export function findTemplate(templateId: string): Template | null {
  return readCatalogIndex().byId.get(templateId) ?? null;
}
