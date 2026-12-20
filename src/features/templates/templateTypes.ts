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

/** One set of questions: 15 to 30 about one part of a subject, imported into a topic as a whole or in part. */
export type Template = {
  /** Set id, `'<subjectKey>-<topic-slug>'`, at most 59 characters. Never one of `LEGACY_TEMPLATE_IDS`. */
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
  /** 1-based place within the subject. */
  order: number;
  /** The grade span (`'Grades 7 to 10'`), or null. */
  grades: string | null;
  version: number;
  items: TemplateItem[];
};

/** One subject on the subjects screen: how many sets and questions it holds. */
export type TemplateSubject = { subjectKey: string; subject: string; setCount: number; questionCount: number };
