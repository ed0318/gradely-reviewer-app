import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/** AC10: the browse files read bundled content only: no database, no network, no import code. */
const ROOT = fileURLToPath(new URL('../../../../', import.meta.url));
const BROWSE_FILES = [
  'app/settings/templates/index.tsx',
  'app/settings/templates/[subjectKey].tsx',
  'src/features/templates/templateBrowseRows.ts',
  'src/features/templates/templateBrowseWords.ts',
  'src/features/templates/hooks/useTemplateBrowse.ts',
  'src/features/templates/components/TemplateBoardPicker.tsx',
  'src/features/templates/components/TemplateBrowseSetRow.tsx',
  'src/features/templates/components/TemplateBrowseQuestionRow.tsx',
  'src/features/templates/components/TemplateBrowseChoice.tsx',
];
const FORBIDDEN = /from '(@\/db|@\/api\/(?!educationLevel)|[^']*templateImportQueries|[^']*templateImportActions|[^']*useTemplateQuestionPicker|[^']*useLocalQuery|@\/lib\/query)[^']*'/;

describe('the browse files', () => {
  it.each(BROWSE_FILES)('%s imports nothing from the database, the api or the import code', (file) => {
    expect(readFileSync(join(ROOT, file), 'utf8')).not.toMatch(FORBIDDEN);
  });

  it('has nothing a person can tick or press to import', () => {
    for (const file of BROWSE_FILES.filter((name) => name.endsWith('.tsx') && !name.includes('SetRow') && !name.includes('Picker'))) {
      const source = readFileSync(join(ROOT, file), 'utf8');
      expect(source).not.toMatch(/accessibilityRole="checkbox"|<Button\b|Select all/);
    }
  });
});
