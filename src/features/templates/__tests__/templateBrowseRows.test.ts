import { describe, expect, it } from 'vitest';
import { listSubjectsWithTemplates, findSubjectTemplates } from '../templateCatalog';
import { buildTemplateBrowseRows } from '../templateBrowseRows';

const subject = listSubjectsWithTemplates('high_school', null, null)[0];
const { templates } = findSubjectTemplates(subject.subjectKey, null)!;

describe('the browse rows', () => {
  it('start with every set collapsed', () => {
    const rows = buildTemplateBrowseRows(templates, new Set());
    expect(rows.every((row) => row.kind === 'set' && !row.isExpanded)).toBe(true);
    expect(rows).toHaveLength(templates.length);
  });

  it('list an open set\'s questions in order, numbered from 1, with four lettered choices and one right answer', () => {
    const rows = buildTemplateBrowseRows(templates, new Set([templates[0].id]));
    const questions = rows.filter((row) => row.kind === 'question');
    expect(questions).toHaveLength(templates[0].items.length);
    expect(questions.map((row) => row.kind === 'question' && row.number)).toEqual(templates[0].items.map((_item, index) => index + 1));
    for (const row of questions) {
      if (row.kind !== 'question' || row.type !== 'multiple') continue;
      expect(row.choices.map((choice) => choice.letter)).toEqual(['A', 'B', 'C', 'D']);
      expect(row.choices.filter((choice) => choice.isCorrect)).toHaveLength(1);
    }
  });

  it('carry the right answer of a true or false question', () => {
    const open = new Set(templates.map((template) => template.id));
    const rows = buildTemplateBrowseRows(templates, open);
    const trueFalse = rows.flatMap((row) => (row.kind === 'question' && row.type === 'truefalse' ? [row] : []));
    for (const row of trueFalse) {
      expect(typeof row.answerIsTrue).toBe('boolean');
      expect(row.choices).toEqual([]);
    }
  });

  it('show two open sets together, each followed by its own questions', () => {
    const rows = buildTemplateBrowseRows(templates, new Set([templates[0].id, templates[1].id]));
    const sets = rows.filter((row) => row.kind === 'set');
    expect(sets.filter((row) => row.kind === 'set' && row.isExpanded)).toHaveLength(2);
    expect(rows).toHaveLength(templates.length + templates[0].items.length + templates[1].items.length);
    expect(rows[templates[0].items.length + 1]).toMatchObject({ kind: 'set', templateId: templates[1].id });
  });
});
