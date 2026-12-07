/**
 * DEV ONLY. The shape of the fact banks the 196 catalog topics are built from.
 * A fact is `[question, answer, wrong, wrong, wrong]`; an essay is `[question, answer guide or null]`.
 */
export type Fact = readonly [prompt: string, answer: string, wrongOne: string, wrongTwo: string, wrongThree: string];
export type EssayPrompt = readonly [prompt: string, guide: string | null];

export type FactBank = {
  key: string;
  /** Decides the wording around a true-or-false item. */
  language: 'en' | 'fil';
  facts: readonly Fact[];
  essays: readonly EssayPrompt[];
};
