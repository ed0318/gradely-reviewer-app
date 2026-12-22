import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { BOARD_SUBJECTS, LEVEL_SUBJECTS, listSubjectDefinitions } from '../levelSubjects';
import { isSchoolGrade, parseGradeSpan } from '../gradeRanges';
import { GRADE_SUBJECTS, LEVEL_GRADES } from '../gradeSubjects';
import { toSubjectKey } from '../subjectKeys';
import type { BoardExam, TemplateLevel } from '../templateTypes';

/** The content lint and the refile script read levelSubjects.ts and repeat toSubjectKey (scripts/templateSubjectKeys.mjs): they must agree with the app. */

type LevelSubjectsRead = Record<string, unknown> & { board_exam: Record<string, Array<{ name: string; slug: string | null }>> };
type ScriptModule = {
  readLevelSubjects: () => LevelSubjectsRead;
  toSubjectKey: (levelSubjects: LevelSubjectsRead, level: string, subject: string, board: string | null) => string;
  listSubjectNames: (levelSubjects: LevelSubjectsRead, level: string, board: string | null) => string[];
  readGradeSubjects: () => { levelGrades: Record<string, number[]>; gradeSubjects: Record<number, string[]> };
  parseGradeSpan: (text: string | null) => { from: number; to: number } | null;
};

const scriptPath = join(fileURLToPath(new URL('../../../../scripts', import.meta.url)), 'templateSubjectKeys.mjs');
const script = (await import(/* @vite-ignore */ pathToFileURL(scriptPath).href)) as ScriptModule;
const read = script.readLevelSubjects();

const BOARDS = Object.keys(BOARD_SUBJECTS) as BoardExam[];
const LEVELS: TemplateLevel[] = ['elementary', 'high_school', 'college', 'board_exam'];

describe('the template scripts read the same subjects as the app', () => {
  it('reads every school level\'s subjects and every board\'s subjects with their short slugs', () => {
    for (const level of ['elementary', 'high_school', 'college'] as const) expect(read[level]).toEqual([...LEVEL_SUBJECTS[level]]);
    expect(Object.keys(read.board_exam)).toEqual(BOARDS);
    for (const board of BOARDS) expect(read.board_exam[board]).toEqual(BOARD_SUBJECTS[board].map((subject) => ({ name: subject.name, slug: subject.slug ?? null })));
  });

  it('gives the key toSubjectKey gives, for every subject of every level and board', () => {
    for (const level of LEVELS) {
      const boards: Array<BoardExam | null> = level === 'board_exam' ? BOARDS : [null];
      for (const board of boards) {
        expect(script.listSubjectNames(read, level, board)).toEqual(listSubjectDefinitions(level, board).map((subject) => subject.name));
        for (const { name } of listSubjectDefinitions(level, board)) expect(script.toSubjectKey(read, level, name, board), `${level} ${board} ${name}`).toBe(toSubjectKey(level, name, board));
      }
    }
    expect(script.toSubjectKey(read, 'board_exam', 'Taxation', 'cpale')).toBe('bd-cpale-taxation');
  });
});

describe('the template scripts read the same grades as the app', () => {
  it('reads each level\'s grades and each grade\'s subjects from gradeSubjects.ts', () => {
    const { levelGrades, gradeSubjects } = script.readGradeSubjects();
    expect(levelGrades).toEqual({ elementary: [...LEVEL_GRADES.elementary], high_school: [...LEVEL_GRADES.high_school], college: [] });
    expect(Object.keys(gradeSubjects).map(Number)).toEqual(Object.keys(GRADE_SUBJECTS).map(Number));
    for (const [grade, subjects] of Object.entries(GRADE_SUBJECTS)) expect(gradeSubjects[Number(grade)], `grade ${grade}`).toEqual([...subjects]);
  });

  it('turns a grade span into the range parseGradeSpan gives, and refuses what it refuses', () => {
    for (const text of ['Grades 4 to 6', 'Grades 7 to 10', 'Grades 11 to 12', null]) expect(script.parseGradeSpan(text), String(text)).toEqual(parseGradeSpan(text));
    for (const text of ['Grade 5', 'Grades 6 to 4', 'Grades 0 to 3', 'Grades 11 to 13']) {
      expect(() => script.parseGradeSpan(text), text).toThrow(RangeError);
      expect(() => parseGradeSpan(text), text).toThrow(RangeError);
    }
    expect(isSchoolGrade(script.parseGradeSpan('Grades 4 to 6')?.from)).toBe(true);
  });
});
