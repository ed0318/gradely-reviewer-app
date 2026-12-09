/** What the topic screen says around exporting a topic's questions. */
export const EXPORT_NOTICE = {
  title: 'Export questions',
  unavailable: 'This device cannot share files.',
  failed: 'The file could not be made. Nothing was changed. Try again.',
  empty: 'This topic has no questions to export yet.',
  missingTitle: 'Topic not found',
  missing: 'It may have been deleted.',
} as const;

export const ANNOUNCE_EXPORTING = 'Making the file.';

/** The ⋮ menu row on a topic, and the label of the spinner that replaces the ⋮ while the file is made. */
export const EXPORT_MENU = {
  label: 'Export questions to Excel',
  hint: "Share this topic's questions and answers as a spreadsheet.",
  busyLabel: 'Making the file',
} as const;
