import { TEMPLATE_IMPORT_WORDS } from '@/features/templates/templateImportWords';

/** An empty topic's actions (redesign R-6): write, import from templates (not for level Other), import from Excel. The ⋮ menu keeps the longer "Import questions from Excel". */
export const EMPTY_TOPIC = {
  title: 'No questions yet',
  subtitle: 'Write your own, or import from templates or Excel.',
  /** For level Other, which has no templates. */
  subtitleWithoutTemplates: 'Write one, or import many from Excel.',
  write: { label: 'Write a question', hint: 'Opens a blank question' },
  importTemplates: TEMPLATE_IMPORT_WORDS.emptyButton,
  import: { label: 'Import from Excel', hint: 'Opens the Excel import' },
} as const;
