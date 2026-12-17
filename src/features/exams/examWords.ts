/** What New exam says about a template topic's size (D-C9). */
export const TEMPLATE_EXAM_WORDS = {
  countLabel: 'NUMBER OF QUESTIONS',
  fewerLabel: 'Fewer questions',
  moreLabel: 'More questions',
  inputLabel: 'Number of questions',
  range: (min: number, max: number) => `${min} to ${max}`,
  allQuestions: (count: number) => `All ${count} ${count === 1 ? 'question' : 'questions'} are used. You can pick how many once the topic has 15.`,
} as const;
