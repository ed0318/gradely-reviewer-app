import { describe, expect, it } from 'vitest';
import { cleanTemplateGrades } from '@/features/preferences/preferenceParsing';
import { GRADE_SUBJECTS } from '../gradeSubjects';
import { parseGradeParam } from '../gradeRouteParam';
import { isGradeInRange } from '../gradeRanges';
import { buildTemplateBrowseRows } from '../templateBrowseRows';
import { describeBrowseSetCount, describeBrowseSetLabel } from '../templateBrowseWords';
import { findSubjectTemplates, hasGradeChoice, listGradesWithTemplates, listSubjectsWithTemplates, listTemplatesOfLevel } from '../templateCatalog';
import { describeGradeNote, describeGrades, describeNoGradeSetsTitle, describeSetLineWithGrades } from '../templateImportWords';
import { buildTemplatePickerRows } from '../templatePickerRows';

describe('the grade filter of the catalogue', () => {
  it('lists every subject in the catalogue order when no grade is picked, and ignores a grade for College and Board exam', () => {
    for (const level of ['elementary', 'high_school', 'college'] as const) {
      const names = listSubjectsWithTemplates(level, null, null).map((entry) => entry.subject);
      expect(names.length).toBeGreaterThan(0);
    }
    expect(listSubjectsWithTemplates('college', null, 5)).toEqual(listSubjectsWithTemplates('college', null, null));
    expect(listSubjectsWithTemplates('board_exam', 'let', 5)).toEqual(listSubjectsWithTemplates('board_exam', 'let', null));
  });

  it('counts only the sets that cover the grade, and puts the grade subjects in DepEd order first', () => {
    for (const [level, grade] of [['elementary', 2], ['elementary', 3], ['elementary', 5], ['high_school', 8], ['high_school', 11], ['high_school', 12]] as const) {
      const listed = listSubjectsWithTemplates(level, null, grade);
      const covering = listTemplatesOfLevel(level).filter((template) => isGradeInRange(grade, template.grades));
      expect(listed.reduce((total, entry) => total + entry.setCount, 0)).toBe(covering.length);
      for (const entry of listed) {
        const own = covering.filter((template) => template.subject === entry.subject);
        expect(entry.setCount).toBe(own.length);
        expect(entry.questionCount).toBe(own.reduce((total, template) => total + template.items.length, 0));
      }
      const names = listed.map((entry) => entry.subject);
      const gradeFirst = names.filter((name) => GRADE_SUBJECTS[grade].includes(name));
      expect(names.slice(0, gradeFirst.length)).toEqual(gradeFirst);
      expect(gradeFirst).toEqual(GRADE_SUBJECTS[grade].filter((name) => names.includes(name)));
    }
  });

  it('lists Grade 1 with its five subjects in DepEd order, one set of 20 questions each', () => {
    const listed = listSubjectsWithTemplates('elementary', null, 1);
    expect(listed.map((entry) => entry.subject)).toEqual(['Language', 'Reading and Literacy', 'Mathematics', 'Edukasyon sa Pagpapakatao', 'Makabansa']);
    expect(listed.map((entry) => [entry.setCount, entry.questionCount])).toEqual(Array(5).fill([1, 20]));
  });

  it('lists Grade 2 with its five subjects in DepEd order, one set of 20 questions each', () => {
    const listed = listSubjectsWithTemplates('elementary', null, 2);
    expect(listed.map((entry) => entry.subject)).toEqual(['Filipino', 'English', 'Mathematics', 'Edukasyon sa Pagpapakatao', 'Makabansa']);
    expect(listed.map((entry) => [entry.setCount, entry.questionCount])).toEqual(Array(5).fill([1, 20]));
  });

  it('lists Grade 3 with its six subjects in DepEd order, one set of 20 questions each', () => {
    const listed = listSubjectsWithTemplates('elementary', null, 3);
    expect(listed.map((entry) => entry.subject)).toEqual(['Filipino', 'English', 'Mathematics', 'Science', 'Edukasyon sa Pagpapakatao', 'Makabansa']);
    expect(listed.map((entry) => [entry.setCount, entry.questionCount])).toEqual(Array(6).fill([1, 20]));
  });

  it('lists Grade 12 with its six core subjects first, then the four from the 11–12 span (AC5)', () => {
    const listed = listSubjectsWithTemplates('high_school', null, 12);
    expect(listed.map((entry) => entry.subject)).toEqual([
      'Media and Information Literacy',
      'Introduction to the Philosophy of the Human Person',
      'Contemporary Philippine Arts from the Regions',
      '21st Century Literature',
      'Understanding Culture, Society and Politics',
      'Physical Science',
      'General Mathematics',
      'Earth and Life Science',
      'Oral Communication',
      'Personal Development',
    ]);
    expect(listed.slice(0, 6).map((entry) => [entry.setCount, entry.questionCount])).toEqual(Array(6).fill([1, 20]));
    expect(listed.slice(6).map((entry) => entry.setCount)).toEqual(Array(4).fill(3));
  });

  it('offers only grades that have a set, ascending, and a picker only where the choice changes the list', () => {
    expect(listGradesWithTemplates('college')).toEqual([]);
    for (const level of ['elementary', 'high_school'] as const) {
      const grades = listGradesWithTemplates(level);
      expect(grades).toEqual([...grades].sort((first, second) => first - second));
      expect(grades.every((grade) => listTemplatesOfLevel(level).some((template) => isGradeInRange(grade, template.grades)))).toBe(true);
    }
    expect(listGradesWithTemplates('high_school')).toEqual(expect.arrayContaining([7, 8, 9, 10, 11, 12]));
    expect(hasGradeChoice('high_school')).toBe(true);
    expect(listGradesWithTemplates('elementary')).toEqual([1, 2, 3, 4, 5, 6]);
    expect(hasGradeChoice('elementary')).toBe(true);
    expect(hasGradeChoice('college')).toBe(false);
  });

  it('filters one subject by grade: only covering sets, in order; a known subject with none gives an empty list; an unknown key gives null', () => {
    const all = findSubjectTemplates('hs-mathematics', null)!;
    const seven = findSubjectTemplates('hs-mathematics', 7)!;
    expect(seven.subject).toBe(all.subject);
    expect(seven.templates.length).toBeGreaterThan(0);
    expect(seven.templates.every((template) => isGradeInRange(7, template.grades))).toBe(true);
    expect(seven.templates.map((template) => template.order)).toEqual(seven.templates.map((template) => template.order).sort((first, second) => first - second));
    expect(findSubjectTemplates('hs-mathematics', 12)).toEqual({ subject: all.subject, templates: [] });
    expect(findSubjectTemplates('hs-no-such-subject', 7)).toBeNull();
  });
});

describe('the grade route param', () => {
  it('reads 1 to 12 and treats anything else as no grade', () => {
    expect(parseGradeParam('5')).toBe(5);
    expect(parseGradeParam('12')).toBe(12);
    for (const bad of [undefined, '', '0', '13', '99', '5.5', 'five', ' 5', '05x']) expect(parseGradeParam(bad)).toBeNull();
    expect(parseGradeParam(['7', '8'])).toBe(7);
  });
});

describe('the saved grades', () => {
  it('default to all grades and keep each level only when the grade belongs to it (AC10)', () => {
    expect(cleanTemplateGrades(undefined)).toEqual({ elementary: null, high_school: null });
    expect(cleanTemplateGrades({ elementary: 5, high_school: 11 })).toEqual({ elementary: 5, high_school: 11 });
    expect(cleanTemplateGrades({ elementary: 9, high_school: 3 })).toEqual({ elementary: null, high_school: null });
    expect(cleanTemplateGrades({ elementary: '5', high_school: 13 })).toEqual({ elementary: null, high_school: null });
    expect(cleanTemplateGrades({ elementary: 0, high_school: 7.5 })).toEqual({ elementary: null, high_school: null });
    expect(cleanTemplateGrades({ elementary: 6, high_school: 'x' })).toEqual({ elementary: 6, high_school: null });
    expect(cleanTemplateGrades([5])).toEqual({ elementary: null, high_school: null });
  });
});

describe('the grade words and set rows', () => {
  it('say one grade or a span, and nothing for a set with no grades', () => {
    expect(describeGrades({ from: 5, to: 5 })).toBe('Grade 5');
    expect(describeGrades({ from: 4, to: 6 })).toBe('Grades 4 to 6');
    expect(describeGrades(null)).toBeNull();
    expect(describeSetLineWithGrades('20 questions', 'Grade 5')).toBe('20 questions · Grade 5');
    expect(describeSetLineWithGrades('All 20 already in this topic', 'Grades 11 to 12')).toBe('All 20 already in this topic · Grades 11 to 12');
    expect(describeSetLineWithGrades('20 questions', null)).toBe('20 questions');
    expect(describeBrowseSetCount(20, 'Grade 5')).toBe('20 questions · Grade 5');
    expect(describeBrowseSetLabel('Linear equations', 20, true, 'Grades 4 to 6')).toBe('Hide questions in Linear equations, 20 questions, Grades 4 to 6');
    expect(describeGradeNote(5)).toBe('Showing Grade 5 only');
    expect(describeNoGradeSetsTitle(5)).toBe('No sets for Grade 5');
  });

  it('carry each set\'s grades on the browse and picker rows', () => {
    const { templates } = findSubjectTemplates('hs-mathematics', 8)!;
    const browse = buildTemplateBrowseRows(templates, new Set());
    const picker = buildTemplatePickerRows(templates, { tickedIds: new Set(), alreadyInIds: new Set(), expandedIds: new Set() });
    templates.forEach((template, index) => {
      expect(browse[index]).toMatchObject({ gradesText: describeGrades(template.grades) });
      expect(picker[index]).toMatchObject({ gradesText: describeGrades(template.grades) });
    });
    const college = findSubjectTemplates(listSubjectsWithTemplates('college', null, null)[0].subjectKey, null)!;
    expect(buildTemplateBrowseRows(college.templates, new Set())[0]).toMatchObject({ gradesText: null });
  });
});
