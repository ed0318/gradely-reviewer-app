import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

/**
 * QA (T5, AC15): the content lint passes on the bundled files, and its grade rules catch the mistakes a new batch could make.
 * It runs on a copy of the scripts and content in a temporary folder, so the app's files are never touched.
 */
const ROOT = fileURLToPath(new URL('../../../../', import.meta.url));
const TEMPLATES = join('src', 'features', 'templates');
type Raw = { id: string; subject: string; subjectKey: string; order: number; grades: unknown; items: Array<{ id: string }> };

let copy = '';
beforeEach(() => {
  copy = mkdtempSync(join(tmpdir(), 'template-lint-'));
  for (const file of ['lint-template-content.mjs', 'templateSubjectKeys.mjs']) cpSync(join(ROOT, 'scripts', file), join(copy, 'scripts', file));
  for (const file of ['levelSubjects.ts', 'gradeSubjects.ts', 'legacyTemplateIds.ts', 'content']) cpSync(join(ROOT, TEMPLATES, file), join(copy, TEMPLATES, file), { recursive: true });
});
afterEach(() => rmSync(copy, { recursive: true, force: true }));

const lint = () => {
  const run = spawnSync(process.execPath, [join(copy, 'scripts', 'lint-template-content.mjs')], { encoding: 'utf8' });
  return { code: run.status, output: `${run.stdout}${run.stderr}` };
};
function change(level: string, id: string, edit: (set: Raw) => void): void {
  const path = join(copy, TEMPLATES, 'content', `${level}.json`);
  const sets = JSON.parse(readFileSync(path, 'utf8')) as Raw[];
  const set = sets.find((entry) => entry.id === id);
  if (!set) throw new Error(`no set ${id}`);
  edit(set);
  writeFileSync(path, JSON.stringify(sets));
}
function rename(set: Raw, id: string): void {
  set.id = id;
  set.items.forEach((item, index) => (item.id = `${id}-${String(index + 1).padStart(4, '0')}`));
}

describe('the content lint', () => {
  it('passes on the bundled files', () => {
    expect(lint()).toMatchObject({ code: 0 });
  });

  it.each<[string, string, string, (set: Raw) => void, string]>([
    ['a span as the old text', 'elementary', 'el-english-parts-of-speech', (set) => (set.grades = 'Grades 4 to 6'), 'grades must be { from, to }'],
    ['no grades on a school set', 'high_school', 'hs-general-science-g11', (set) => (set.grades = null), 'grades must be { from, to }'],
    ['a range the wrong way round', 'elementary', 'el-english-parts-of-speech', (set) => (set.grades = { from: 6, to: 4 }), 'grades from 6 is after to 4'],
    ['a High School grade on an Elementary set', 'elementary', 'el-english-parts-of-speech', (set) => (set.grades = { from: 4, to: 7 }), "are not within elementary's grades"],
    ['a span across Junior and Senior High', 'high_school', 'hs-english-literature', (set) => (set.grades = { from: 10, to: 11 }), 'cross Junior High'],
    ['a subject the grade does not study', 'elementary', 'el-mapeh-music-notes-and-rhythm', (set) => (set.grades = { from: 3, to: 6 }), 'is not studied in Grade 3'],
    ['grades on a College set', 'college', '', (set) => (set.grades = { from: 11, to: 12 }), 'grades must be null for college'],
    ['a grade set id that disagrees with its grades', 'high_school', 'hs-general-mathematics-g11', (set) => (set.grades = { from: 12, to: 12 }), 'id ends in -g11, so grades must be'],
    ['a grade set with the order of an old set', 'high_school', 'hs-general-science-g11', (set) => (set.order = 1), "a grade set's order is grade x 10 + n = 111"],
    ['a title slug before the grade suffix', 'high_school', 'hs-general-science-g11', (set) => rename(set, 'hs-general-science-matter-g11'), 'a grade set id is hs-general-science-g11'],
  ])('refuses %s', (_name, level, id, edit, message) => {
    const target = id || (JSON.parse(readFileSync(join(copy, TEMPLATES, 'content', `${level}.json`), 'utf8')) as Raw[])[0].id;
    change(level, target, edit);
    const { code, output } = lint();
    expect(output).toContain(message);
    expect(code).toBe(1);
  });
});
