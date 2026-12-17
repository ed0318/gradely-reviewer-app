import type { EducationLevel } from '@/api/educationLevel';

/**
 * The bundled topic templates (Phase C). They live only in the app: reviewer-api knows the person's level and
 * nothing about templates. The shape is the one the spec defines, so the content files can be authored and checked
 * on their own.
 */

/** The levels that have templates. `other` is a choice the person makes; it has none (its list says so). */
export type TemplateLevel = Exclude<EducationLevel, 'other'>;

/** A board exam in the Board exam level's filter. Only LET has templates at launch. */
export type BoardExam = 'let' | 'cse' | 'nle' | 'cpale';

export type TemplateChoice = { text: string; isCorrect: boolean };

export type TemplateItem = {
  /** Stable, e.g. `'hs-mathematics-0042'`; it becomes `topic_questions.template_item_id`. */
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

export type Template = {
  /** Stable, e.g. `'hs-mathematics'`; it becomes `topics.template_id`. */
  id: string;
  level: TemplateLevel;
  /** Set only on a board exam template. */
  board: BoardExam | null;
  /** A name from `levelSubjects.ts`. */
  subject: string;
  title: string;
  /** The grade span (`'Grades 7 to 10'`), or null. */
  grades: string | null;
  version: number;
  items: TemplateItem[];
};

/** What the list shows of a template: no questions, so a list of them is cheap to hold. */
export type TemplateSummary = Pick<Template, 'id' | 'level' | 'board' | 'subject' | 'title' | 'grades'> & { itemCount: number };
