import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parseGradeParam } from '../gradeRouteParam';
import { GRADE_SUBJECTS, LEVEL_GRADES, type GradedLevel } from '../gradeSubjects';
import { LEVEL_SUBJECTS } from '../levelSubjects';
import { findSubjectTemplates, findTemplate, listGradesWithTemplates, listSubjectsWithTemplates, listTemplatesOfLevel } from '../templateCatalog';
import type { SchoolGrade, Template } from '../templateTypes';

/**
 * QA (T5, per-grade templates): the 60 school sets that shipped before grades, seen through the filter (AC2 to AC5, AC7, AC9).
 * They are named by the frozen list, and their spans are written out here from the spec's migration table, not read from the content
 * under test. New sets may be added at any time: nothing here counts them.
 */
const frozen = JSON.parse(readFileSync(fileURLToPath(new URL('./existingTemplatesFrozen.json', import.meta.url)), 'utf8')) as { sets: Record<string, string> };
const OLD_SCHOOL_IDS = Object.keys(frozen.sets).filter((id) => /^(el|hs)-/.test(id));
const SENIOR_HIGH_KEYS = ['hs-general-mathematics', 'hs-earth-and-life-science', 'hs-oral-communication', 'hs-personal-development'];

function spanInSpec(id: string): { from: SchoolGrade; to: SchoolGrade } {
  if (id.startsWith('el-')) return { from: 4, to: 6 };
  return SENIOR_HIGH_KEYS.some((key) => id.startsWith(`${key}-`)) ? { from: 11, to: 12 } : { from: 7, to: 10 };
}
const oldSets = OLD_SCHOOL_IDS.map((id) => ({ id, span: spanInSpec(id), template: findTemplate(id) as Template }));
const ALL_GRADES = [...LEVEL_GRADES.elementary, ...LEVEL_GRADES.high_school];
const idsOf = (subjectKey: string, grade: SchoolGrade | null) => (findSubjectTemplates(subjectKey, grade)?.templates ?? []).map((template) => template.id);

describe('the 60 school sets from before grades', () => {
  it('are 24 for Grades 4 to 6, 24 for Grades 7 to 10 and 12 for Grades 11 to 12, as migrated', () => {
    const count = (from: number) => oldSets.filter(({ span }) => span.from === from).length;
    expect([oldSets.length, count(4), count(7), count(11)]).toEqual([60, 24, 24, 12]);
    for (const { id, span, template } of oldSets) expect(template.grades, id).toEqual(span);
  });

  it('are listed in every grade they cover and in no other grade', () => {
    for (const { id, span, template } of oldSets) {
      const listedIn = ALL_GRADES.filter((grade) => idsOf(template.subjectKey, grade).includes(id));
      expect(listedIn, id).toEqual(ALL_GRADES.filter((grade) => grade >= span.from && grade <= span.to));
    }
  });

  it('are all still listed with no grade, in their old order, ahead of any set made for one grade', () => {
    for (const key of new Set(oldSets.map(({ template }) => template.subjectKey))) {
      const old = oldSets.filter(({ template }) => template.subjectKey === key).sort((first, second) => first.template.order - second.template.order);
      expect(old, key).toHaveLength(3);
      expect(idsOf(key, null).slice(0, 3), key).toEqual(old.map(({ id }) => id));
      expect(idsOf(key, old[0].span.from).slice(0, 3), key).toEqual(old.map(({ id }) => id));
    }
  });
});

describe('All, and each grade', () => {
  it.each(['elementary', 'high_school'] as const)('%s: All lists every set once, in the subject order from before grades', (level) => {
    const listed = listSubjectsWithTemplates(level, null, null);
    expect(listed.reduce((total, entry) => total + entry.setCount, 0)).toBe(listTemplatesOfLevel(level).length);
    expect(listed.flatMap((entry) => idsOf(entry.subjectKey, null)).sort()).toEqual(listTemplatesOfLevel(level).map((template) => template.id).sort());
    const names = listed.map((entry) => entry.subject);
    expect(names).toEqual(LEVEL_SUBJECTS[level].filter((name) => names.includes(name)));
    for (const { template } of oldSets.filter((set) => set.template.level === level)) expect(names).toContain(template.subject);
  });

  it('every set of a school level is reachable from at least one offered grade', () => {
    for (const level of ['elementary', 'high_school'] as GradedLevel[]) {
      const reached = new Set(listGradesWithTemplates(level).flatMap((grade) => listSubjectsWithTemplates(level, null, grade).flatMap((entry) => idsOf(entry.subjectKey, grade))));
      expect([...reached].sort()).toEqual(listTemplatesOfLevel(level).map((template) => template.id).sort());
    }
  });

  it('every subject row of every offered grade opens to exactly the sets and questions it counted', () => {
    for (const level of ['elementary', 'high_school'] as GradedLevel[]) {
      for (const grade of listGradesWithTemplates(level)) {
        const listed = listSubjectsWithTemplates(level, null, grade);
        expect(listed.length, `grade ${grade}`).toBeGreaterThan(0);
        for (const entry of listed) {
          // The way the screens open it: the grade goes through the route as text.
          const opened = findSubjectTemplates(entry.subjectKey, parseGradeParam(String(grade)));
          expect(opened?.templates.length, `${entry.subjectKey} ${grade}`).toBe(entry.setCount);
          expect(opened?.templates.reduce((total, template) => total + template.items.length, 0), `${entry.subjectKey} ${grade}`).toBe(entry.questionCount);
        }
      }
    }
  });

  it('Grades 4, 5 and 6 list their eight subjects in DepEd order, and Grades 7 to 10 theirs (AC3)', () => {
    for (const grade of [4, 5, 6] as const) expect(listSubjectsWithTemplates('elementary', null, grade).map((entry) => entry.subject), `grade ${grade}`).toEqual(GRADE_SUBJECTS[grade]);
    for (const grade of [7, 8, 9, 10] as const) expect(listSubjectsWithTemplates('high_school', null, grade).map((entry) => entry.subject), `grade ${grade}`).toEqual(GRADE_SUBJECTS[grade]);
  });

  it('Grade 11 lists the five core subjects, then the three from the old span, and only it has the Grade 11 set (AC4, AC7)', () => {
    expect(listSubjectsWithTemplates('high_school', null, 11).map((entry) => entry.subject)).toEqual([...GRADE_SUBJECTS[11], 'Earth and Life Science', 'Oral Communication', 'Personal Development']);
    expect(idsOf('hs-general-mathematics', 11).slice(0, 4)).toEqual([...idsOf('hs-general-mathematics', 12).slice(0, 3), 'hs-general-mathematics-g11']);
    expect(idsOf('hs-general-mathematics', 12)).not.toContain('hs-general-mathematics-g11');
    expect(idsOf('hs-general-mathematics', 10)).toEqual([]);
  });

  it('sorts the opened sets by order, spans before single grades, for every subject and grade (AC7)', () => {
    for (const level of ['elementary', 'high_school'] as GradedLevel[]) {
      for (const grade of [null, ...listGradesWithTemplates(level)]) {
        for (const entry of listSubjectsWithTemplates(level, null, grade)) {
          const sets = findSubjectTemplates(entry.subjectKey, grade)?.templates ?? [];
          const orders = sets.map((template) => template.order);
          expect(orders, `${entry.subjectKey} ${grade}`).toEqual([...new Set(orders)].sort((first, second) => first - second));
          const isSingle = sets.map((template) => template.grades?.from === template.grades?.to);
          expect(isSingle, `${entry.subjectKey} ${grade}`).toEqual([...isSingle].sort((first, second) => Number(first) - Number(second)));
        }
      }
    }
  });
});

describe('the catalogue is not changed by reading it', () => {
  it('filtering and sorting leave the bundled list as it was', () => {
    const before = listTemplatesOfLevel('high_school').map((template) => template.id);
    findSubjectTemplates('hs-general-mathematics', 11);
    findSubjectTemplates('hs-general-mathematics', null);
    listSubjectsWithTemplates('high_school', null, 11);
    expect(listTemplatesOfLevel('high_school').map((template) => template.id)).toEqual(before);
  });
});
