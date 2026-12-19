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
  /** Stable, `'<topic template id>-NNNN'`; it becomes `topic_questions.template_item_id`. */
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

/** One topic template: 15 to 30 questions about one part of a subject. It is what a person imports, one at a time. */
export type Template = {
  /** Topic template id, `'<subjectKey>-<topic-slug>'`, at most 59 characters; it becomes `topics.template_id`. Never one of `LEGACY_TEMPLATE_IDS`. */
  id: string;
  level: TemplateLevel;
  /** Set only on a board exam topic. */
  board: BoardExam | null;
  /** A name from `levelSubjects.ts`. */
  subject: string;
  /** `toSubjectKey(level, subject, board)`: groups the topics of one subject. Never stored in SQLite. */
  subjectKey: string;
  /** The topic's own title; it stands alone, because it names the topic the person imports. */
  title: string;
  /** 1-based place within the subject. */
  order: number;
  /** The grade span (`'Grades 7 to 10'`), or null. */
  grades: string | null;
  version: number;
  items: TemplateItem[];
};

/** What the list shows of a topic template: no questions, so a list of them is cheap to hold. */
export type TemplateSummary = Pick<Template, 'id' | 'level' | 'board' | 'subject' | 'subjectKey' | 'title' | 'grades' | 'order'> & { itemCount: number };

/** One subject of a level and what the app holds for it. `topicCount` 0 shows as "Coming soon". */
export type SubjectSummary = {
  subjectKey: string;
  subject: string;
  topicCount: number;
  itemCount: number;
};
