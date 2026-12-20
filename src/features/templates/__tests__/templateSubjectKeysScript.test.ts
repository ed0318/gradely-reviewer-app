import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { BOARD_SUBJECTS, LEVEL_SUBJECTS, listSubjectDefinitions } from '../levelSubjects';
import { toSubjectKey } from '../subjectKeys';
import type { BoardExam, TemplateLevel } from '../templateTypes';

/** The content lint and the refile script read levelSubjects.ts and repeat toSubjectKey (scripts/templateSubjectKeys.mjs): they must agree with the app. */

type LevelSubjectsRead = Record<string, unknown> & { board_exam: Record<string, Array<{ name: string; slug: string | null }>> };
type ScriptModule = {
  readLevelSubjects: () => LevelSubjectsRead;
  toSubjectKey: (levelSubjects: LevelSubjectsRead, level: string, subject: string, board: string | null) => string;
  listSubjectNames: (levelSubjects: LevelSubjectsRead, level: string, board: string | null) => string[];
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
