import type { EducationLevel } from '@/api/educationLevel';
import boardExam from './content/board_exam.json';
import college from './content/college.json';
import elementary from './content/elementary.json';
import highSchool from './content/high_school.json';
import { findTemplateLevel } from './templateIds';
import type { BoardExam, Template, TemplateLevel, TemplateSummary } from './templateTypes';

/**
 * The bundled templates, read by id or by level. The content is JSON in the app, so every read works offline and
 * cannot fail to load. Only the template screens import this file; the rest of the app tells a template's level
 * from the id alone (`templateIds.ts`).
 */

// The JSON files are written to the `Template` shape by the content build; the cast says only what the importer cannot infer.
const TEMPLATES_BY_LEVEL: Record<TemplateLevel, readonly Template[]> = {
  elementary: elementary as unknown as Template[],
  high_school: highSchool as unknown as Template[],
  college: college as unknown as Template[],
  board_exam: boardExam as unknown as Template[],
};

const toSummary = (template: Template): TemplateSummary => ({
  id: template.id,
  level: template.level,
  board: template.board,
  subject: template.subject,
  title: template.title,
  grades: template.grades,
  itemCount: template.items.length,
});

/** Every bundled template of a level, whole. For the content checks. */
export function listTemplatesOfLevel(level: TemplateLevel): readonly Template[] {
  return TEMPLATES_BY_LEVEL[level];
}

/**
 * The templates the list shows: the person's level only (Ed, 18 Dec). `other` has none at launch, so its list is empty
 * and says so. The board filter narrows the Board exam level; it is never a level of its own.
 */
export function listTemplatesForLevel(level: EducationLevel, board: BoardExam | null): TemplateSummary[] {
  if (level === 'other') return [];
  const templates = TEMPLATES_BY_LEVEL[level];
  return templates.filter((template) => level !== 'board_exam' || board === null || template.board === board).map(toSummary);
}

/** One template with its questions, or null for an id the app does not have (a template removed by a later update). */
export function findTemplate(templateId: string): Template | null {
  const level = findTemplateLevel(templateId);
  if (!level) return null;
  return TEMPLATES_BY_LEVEL[level].find((template) => template.id === templateId) ?? null;
}
