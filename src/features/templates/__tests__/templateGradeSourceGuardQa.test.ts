import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/** QA (T5, AC13): the files of the grade filter read bundled content and the phone's preferences only: no database, no network. */
const ROOT = fileURLToPath(new URL('../../../../', import.meta.url));
const GRADE_FILES = [
  'src/features/templates/gradeRanges.ts',
  'src/features/templates/gradeRouteParam.ts',
  'src/features/templates/gradeSubjects.ts',
  'src/features/templates/templateCatalog.ts',
  'src/features/templates/hooks/useShowAllGrades.ts',
  'src/features/templates/hooks/useTemplateSubjects.ts',
  'src/features/templates/components/TemplateGradeNote.tsx',
  'src/features/templates/components/TemplateGradePicker.tsx',
];
const FORBIDDEN = /from '(@\/db|@\/api|expo-sqlite|[^']*templateImportQueries|[^']*templateImportActions|@\/lib\/query)[^']*'|\bfetch\(|XMLHttpRequest/;

describe('the grade filter files', () => {
  it.each(GRADE_FILES)('%s has no database and no network', (file) => {
    expect(readFileSync(join(ROOT, file), 'utf8')).not.toMatch(FORBIDDEN);
  });

  it('would catch one (the check itself works)', () => {
    expect("import { openDatabase } from '@/db/client';").toMatch(FORBIDDEN);
    expect("import { saveLevel } from '@/api/educationLevel';").toMatch(FORBIDDEN);
  });
});
