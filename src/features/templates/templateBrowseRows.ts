import { describeGrades } from './templateImportWords';
import type { Template } from './templateTypes';

export type TemplateBrowseChoiceRow = { letter: string; text: string; isCorrect: boolean };

export type TemplateBrowseRow =
  | { kind: 'set'; key: string; templateId: string; title: string; questionCount: number; gradesText: string | null; isExpanded: boolean }
  | {
      kind: 'question';
      key: string;
      itemId: string;
      number: number;
      text: string;
      type: 'multiple' | 'truefalse';
      choices: TemplateBrowseChoiceRow[];
      answerIsTrue: boolean | null;
    };

const LETTERS = ['A', 'B', 'C', 'D'] as const;

type QuestionRow = Extract<TemplateBrowseRow, { kind: 'question' }>;

/** A set's question rows never change, so they are built once per set and reused on every toggle: a row keeps its object and its `choices` array, and `React.memo` skips it. */
const questionRowsOfTemplate = new WeakMap<Template, readonly QuestionRow[]>();

function readQuestionRows(template: Template): readonly QuestionRow[] {
  const cached = questionRowsOfTemplate.get(template);
  if (cached) return cached;
  const built = template.items.map<QuestionRow>((item, index) => ({
    kind: 'question',
    key: item.id,
    itemId: item.id,
    number: index + 1,
    text: item.question,
    type: item.type,
    choices: item.type === 'multiple' ? (item.choices ?? []).map((choice, at) => ({ letter: LETTERS[at] ?? String(at + 1), text: choice.text, isCorrect: choice.isCorrect })) : [],
    answerIsTrue: item.type === 'truefalse' ? (item.answerIsTrue ?? null) : null,
  }));
  questionRowsOfTemplate.set(template, built);
  return built;
}

/** The browse list: each set, collapsed, then its questions in order (numbered from 1) when it is open. Pure; only the set rows are made anew on a toggle. */
export function buildTemplateBrowseRows(templates: readonly Template[], expandedIds: ReadonlySet<string>): TemplateBrowseRow[] {
  const rows: TemplateBrowseRow[] = [];
  for (const template of templates) {
    const isExpanded = expandedIds.has(template.id);
    rows.push({ kind: 'set', key: template.id, templateId: template.id, title: template.title, questionCount: template.items.length, gradesText: describeGrades(template.grades), isExpanded });
    if (isExpanded) rows.push(...readQuestionRows(template));
  }
  return rows;
}
