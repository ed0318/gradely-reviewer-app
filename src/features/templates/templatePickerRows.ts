import { describeGrades } from './templateImportWords';
import type { Template } from './templateTypes';

/** A set's box: none of its open questions ticked, some of them, or all (also what a set that is wholly in the topic shows). */
export type SetTickState = 'none' | 'some' | 'all';

export type TemplatePickerRow =
  | { kind: 'set'; key: string; templateId: string; title: string; questionCount: number; gradesText: string | null; alreadyInCount: number; tickState: SetTickState; isExpanded: boolean }
  | { kind: 'question'; key: string; itemId: string; number: number; text: string; isTicked: boolean; isAlreadyIn: boolean };

type Picked = {
  /** What the person ticked. An item already in the topic is never counted from here. */
  tickedIds: ReadonlySet<string>;
  /** The template items the topic already holds. */
  alreadyInIds: ReadonlySet<string>;
  /** The sets opened to show their questions. */
  expandedIds: ReadonlySet<string>;
};

/**
 * The picker list: each set, then its questions when it is open. A set's state counts only the questions not yet in the
 * topic, so ticking a set ticks what is left and a set with nothing left reads as all ticked. A question already in the
 * topic shows ticked and cannot change. Pure: the screen's hook holds the sets and what was picked.
 */
export function buildTemplatePickerRows(templates: readonly Template[], picked: Picked): TemplatePickerRow[] {
  const { tickedIds, alreadyInIds, expandedIds } = picked;
  const rows: TemplatePickerRow[] = [];
  for (const template of templates) {
    const alreadyInCount = template.items.filter((item) => alreadyInIds.has(item.id)).length;
    const openCount = template.items.length - alreadyInCount;
    const tickedCount = template.items.filter((item) => !alreadyInIds.has(item.id) && tickedIds.has(item.id)).length;
    const tickState: SetTickState = tickedCount === 0 ? (openCount === 0 ? 'all' : 'none') : tickedCount === openCount ? 'all' : 'some';
    const isExpanded = expandedIds.has(template.id);
    rows.push({ kind: 'set', key: template.id, templateId: template.id, title: template.title, questionCount: template.items.length, gradesText: describeGrades(template.grades), alreadyInCount, tickState, isExpanded });
    if (!isExpanded) continue;
    template.items.forEach((item, index) => {
      const isAlreadyIn = alreadyInIds.has(item.id);
      rows.push({ kind: 'question', key: item.id, itemId: item.id, number: index + 1, text: item.question, isTicked: isAlreadyIn || tickedIds.has(item.id), isAlreadyIn });
    });
  }
  return rows;
}
