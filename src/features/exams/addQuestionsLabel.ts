const MAX_TITLE_LENGTH = 24;

/** Whole characters, so a cut never lands inside an emoji (or its skin tone or joiner). Code points where the engine has no Intl.Segmenter. */
function splitIntoCharacters(text: string): string[] {
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    return Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text), (part) => part.segment);
  }
  return Array.from(text);
}

/** A long topic name keeps its start and its end: "Civil Service — Numeri…cal Ability". */
export function shortenTopicTitle(title: string): string {
  const characters = splitIntoCharacters(title.trim());
  if (characters.length <= MAX_TITLE_LENGTH) return characters.join('');
  const keep = MAX_TITLE_LENGTH - 1;
  const head = Math.ceil(keep / 2);
  const tail = keep - head;
  return `${characters.slice(0, head).join('').trimEnd()}…${characters.slice(characters.length - tail).join('').trimStart()}`;
}

/** The button under "This topic has no questions yet" (redesign R-9). */
export const describeAddQuestionsLabel = (title: string): string => `Add questions to ${shortenTopicTitle(title)}`;

export const ADD_QUESTIONS_HINT = 'Opens the topic';
