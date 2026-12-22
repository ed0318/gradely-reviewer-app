import { describe, expect, it } from 'vitest';
import { GRADE_SUBJECTS, LEVEL_GRADES } from '../gradeSubjects';
import { LEVEL_SUBJECTS } from '../levelSubjects';
import type { SchoolGrade } from '../templateTypes';

/** A literal copy of gradely-app's `suggestedSubjects` names (src/data/mock.ts, 21 Dec 2026). They form the subject keys, so they never change. */
const GRADELY_APP_NAMES = {
  elementary: ['Filipino', 'English', 'Mathematics', 'Science', 'Araling Panlipunan', 'Edukasyon sa Pagpapakatao', 'MAPEH', 'Edukasyong Pantahanan at Pangkabuhayan'],
  high_school: [
    'Filipino',
    'English',
    'Mathematics',
    'Science',
    'Araling Panlipunan',
    'Edukasyon sa Pagpapakatao',
    'MAPEH',
    'Technology and Livelihood Education',
    'General Mathematics',
    'Earth and Life Science',
    'Oral Communication',
    'Personal Development',
  ],
} as const;

const GRADES = Object.keys(GRADE_SUBJECTS).map(Number) as SchoolGrade[];
const levelOf = (grade: SchoolGrade) => (LEVEL_GRADES.elementary.includes(grade) ? 'elementary' : 'high_school');

describe('GRADE_SUBJECTS', () => {
  it('lists every grade from 1 to 12 once, and each grade belongs to one level', () => {
    expect(GRADES).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect([...LEVEL_GRADES.elementary, ...LEVEL_GRADES.high_school]).toEqual(GRADES);
    expect(LEVEL_GRADES.college).toEqual([]);
  });

  it('names only subjects the grade\'s level has in LEVEL_SUBJECTS, each once', () => {
    for (const grade of GRADES) {
      const names = GRADE_SUBJECTS[grade];
      expect(new Set(names).size, `grade ${grade}`).toBe(names.length);
      for (const name of names) expect(LEVEL_SUBJECTS[levelOf(grade)], `grade ${grade} ${name}`).toContain(name);
    }
  });

  it('holds 5, 5, 6, 8, 8, 8, 8, 8, 8, 8, 5 and 6 subjects (DO 010 s.2024; Strengthened SHS; 2016 SHS core)', () => {
    expect(GRADES.map((grade) => GRADE_SUBJECTS[grade].length)).toEqual([5, 5, 6, 8, 8, 8, 8, 8, 8, 8, 5, 6]);
  });

  it('follows the MATATAG learning areas of Grades 1 to 3', () => {
    for (const grade of [1, 2, 3] as const) {
      for (const name of ['Araling Panlipunan', 'MAPEH', 'Edukasyong Pantahanan at Pangkabuhayan']) expect(GRADE_SUBJECTS[grade], `grade ${grade}`).not.toContain(name);
    }
    expect(GRADE_SUBJECTS[1]).not.toContain('Science');
    expect(GRADE_SUBJECTS[2]).not.toContain('Science');
    expect(GRADE_SUBJECTS[3]).toContain('Science');
    expect(GRADE_SUBJECTS[1]).not.toContain('Filipino');
    expect(GRADE_SUBJECTS[1]).not.toContain('English');
  });

  it('keeps every gradely-app subject name in LEVEL_SUBJECTS, in front of the Reviewer-only names', () => {
    for (const level of ['elementary', 'high_school'] as const) {
      expect(LEVEL_SUBJECTS[level].slice(0, GRADELY_APP_NAMES[level].length)).toEqual([...GRADELY_APP_NAMES[level]]);
    }
  });
});
