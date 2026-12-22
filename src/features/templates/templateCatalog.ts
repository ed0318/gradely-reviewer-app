import { isGradeInRange } from './gradeRanges';
import { GRADE_SUBJECTS, LEVEL_GRADES, type GradedLevel } from './gradeSubjects';
import { listSubjectDefinitions, type SchoolLevel } from './levelSubjects';
import { findTemplateLevel } from './templateIds';
import type { BoardExam, SchoolGrade, Template, TemplateLevel, TemplateSubject } from './templateTypes';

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

/** A grade filter means something only at Elementary and High School; College and Board exam sets have no grade. */
function isGradedLevel(level: TemplateLevel): level is GradedLevel {
  return level === 'elementary' || level === 'high_school';
}

/**
 * The subjects of this level (and board) that have questions, in the catalogue's order (gradely-app's subjects, then a
 * board's own), each with how many sets and questions it holds. A subject with no set is left out. A board is read only
 * for Board exam: a school level ignores it, and Board exam with no board has none.
 *
 * A grade (Elementary and High School only; ignored for College and Board exam) counts only the sets whose range covers it,
 * leaves out a subject with none, and puts the grade's own subjects (`GRADE_SUBJECTS`, DepEd's order) first and any other
 * subject a covering set brings (the 11–12 span's) after them. No grade is every set, in the catalogue's order.
 */
export function listSubjectsWithTemplates(level: TemplateLevel, board: BoardExam | null, grade: SchoolGrade | null): TemplateSubject[] {
  const ofBoard = readLevelIndex(level).templates.filter((template) => level !== 'board_exam' || template.board === board);
  const gradeOfLevel = grade !== null && isGradedLevel(level) ? grade : null;
  const own = gradeOfLevel === null ? ofBoard : ofBoard.filter((template) => isGradeInRange(gradeOfLevel, template.grades));
  const names = listSubjectDefinitions(level, level === 'board_exam' ? board : null).map(({ name }) => name);
  const gradeNames = gradeOfLevel === null ? [] : GRADE_SUBJECTS[gradeOfLevel];
  const ordered = [...gradeNames.filter((name) => names.includes(name)), ...names.filter((name) => !gradeNames.includes(name))];
  const subjects: TemplateSubject[] = [];
  for (const name of ordered) {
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

/** The grades of a school level that have at least one set, ascending: what the grade picker offers, so a grade whose sets are not written yet never shows an empty list. */
export function listGradesWithTemplates(level: SchoolLevel): SchoolGrade[] {
  const { templates } = readLevelIndex(level);
  return LEVEL_GRADES[level].filter((grade) => templates.some((template) => isGradeInRange(grade, template.grades)));
}

/**
 * True when picking a grade changes what a level shows: two or more offered grades, and at least one set that does not cover all of them.
 * Until then every grade lists the same sets and the picker would only be noise (Elementary with only the 4–6 span sets).
 */
export function hasGradeChoice(level: SchoolLevel): boolean {
  const grades = listGradesWithTemplates(level);
  if (grades.length < 2) return false;
  return readLevelIndex(level).templates.some((template) => grades.some((grade) => !isGradeInRange(grade, template.grades)));
}

/**
 * One subject's sets by their `order` (spans first, then a grade's own set), or null for a key the app does not have (a link from an older build,
 * or a subject an update removed). With a grade, only the sets whose range covers it: a known subject with none gives an empty list. A College or Board exam subject ignores the grade.
 */
export function findSubjectTemplates(subjectKey: string, grade: SchoolGrade | null): { subject: string; templates: readonly Template[] } | null {
  const level = findTemplateLevel(subjectKey);
  if (!level) return null;
  const ofSubject = readLevelIndex(level).templates.filter((template) => template.subjectKey === subjectKey);
  if (ofSubject.length === 0) return null;
  const gradeOfLevel = grade !== null && isGradedLevel(level) ? grade : null;
  const templates = (gradeOfLevel === null ? ofSubject : ofSubject.filter((template) => isGradeInRange(gradeOfLevel, template.grades))).sort((first, second) => first.order - second.order);
  return { subject: ofSubject[0].subject, templates };
}

/** One set with its questions, or null for an id the app does not have (an old 60-item id, or one a later update removed). */
export function findTemplate(templateId: string): Template | null {
  const level = findTemplateLevel(templateId);
  return level ? (readLevelIndex(level).byId.get(templateId) ?? null) : null;
}
