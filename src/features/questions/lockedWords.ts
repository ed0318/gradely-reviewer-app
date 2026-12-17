/** The words for template content that cannot be changed (Ed 18 Dec). Strings live here, not in the screens. */
export const LOCKED_WORDS = {
  /** The chip on a locked question row. Same words as the template list's tag. */
  chip: 'From template',
  /** Over the locked question's read-only view. */
  questionNote: 'This question is from a template, so you cannot edit or delete it. You can still move it up or down.',
  /** Over a topic made from a template. */
  topicNote: 'This topic is from a template. Its questions are locked and the topic cannot be deleted. You can still add your own questions.',
  eyebrow: 'TEMPLATE QUESTION',
  correct: 'Correct',
} as const;
