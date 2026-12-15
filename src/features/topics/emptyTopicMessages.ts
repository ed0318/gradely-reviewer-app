/** An empty topic's two real actions (redesign R-6). The ⋮ menu keeps the longer "Import questions from Excel". */
export const EMPTY_TOPIC = {
  title: 'No questions yet',
  subtitle: 'Write one, or import many from Excel.',
  write: { label: 'Write a question', hint: 'Opens a blank question' },
  import: { label: 'Import from Excel', hint: 'Opens the Excel import' },
} as const;
