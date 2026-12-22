import type { EducationLevel } from '@/api/educationLevel';

/**
 * The bundled question templates. They live only in the app: reviewer-api knows the person's level and
 * nothing about templates. The shape is the one the spec defines, so the content files can be authored and checked
 * on their own.
 */

/** The levels that have templates. `other` is a choice the person makes; it has none (its list says so). */
export type TemplateLevel = Exclude<EducationLevel, 'other'>;

/** A board exam a Board exam student chooses, each with its own subjects (`BOARD_SUBJECTS`). */
export type BoardExam = 'let' | 'cse' | 'nle' | 'cpale';

export type TemplateChoice = { text: string; isCorrect: boolean };

export type TemplateItem = {
  /** Stable, `'<set id>-NNNN'`. Names the item in the content files and the lint; it is not stored on an imported question. */
  id: string;
  type: 'multiple' | 'truefalse';
  /** The competency the item was written for. Authoring trace only: never shown. */
  competency: string;
  question: string;
  /** Multiple choice: exactly four, exactly one correct. */
  choices?: TemplateChoice[];
  /** True or false: the right answer. */
  answerIsTrue?: boolean;
};

/** A DepEd K–12 grade. Elementary 1–6, High School 7–12 (Junior High 7–10, Senior High 11–12). */
export type SchoolGrade = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

/** The grades a set is for: one grade (`from === to`) or a span shown in every grade it covers. */
export type GradeRange = { from: SchoolGrade; to: SchoolGrade };

/** One set of questions: 15 to 30 about one part of a subject, imported into a topic as a whole or in part. */
export type Template = {
  /**
   * Set id, at most 59 characters, never one of `LEGACY_TEMPLATE_IDS`. `'<subjectKey>-<topic-slug>'` for the sets that were
   * there before grades; `'<subjectKey>-g<grade>'` (or `-g<grade>-<n>` from the second) for a set made for one grade.
   */
  id: string;
  level: TemplateLevel;
  /** Set only on a board exam topic. */
  board: BoardExam | null;
  /** A name from `levelSubjects.ts`. */
  subject: string;
  /** `toSubjectKey(level, subject, board)`: groups the sets of one subject. Never stored in SQLite. */
  subjectKey: string;
  /** The set's own title; it stands alone, because it is read in a list of sets. */
  title: string;
  /**
   * Sort key within the subject: 1–3 for the sets that were there before grades, and `grade × 10 + n` for a set made for one
   * grade (`n` = 1 for the first set of that grade: Grade 5's is 51, Grade 11's is 111).
   */
  order: number;
  /** Elementary and High School: required, within the level's grades. College and Board exam: null. */
  grades: GradeRange | null;
  version: number;
  items: TemplateItem[];
};

/** One subject on the subjects screen: how many sets and questions it holds. */
export type TemplateSubject = { subjectKey: string; subject: string; setCount: number; questionCount: number };
