/** What a question needs to be compared: its type, its words and, for multiple choice, its choice texts. The correct answer is not compared. */
export type QuestionContent = { type: string; question: string; choices?: ReadonlyArray<{ choiceText: string }> };

/** Letters in one Unicode form (so "ñ" typed either way matches), trimmed, and every run of white space as one space. Capital letters and punctuation are kept. */
const normalize = (text: string): string => text.normalize('NFC').trim().replace(/\s+/g, ' ');

/**
 * One string that is the same for two questions exactly when they hold the same content: same type, same wording and (multiple
 * choice only) the same set of choice texts, in any order. True or false, identification and essay compare by type and wording only.
 * The parts are JSON-encoded, so different content can never give the same key. Used for the topic's questions and the template
 * items alike (Addendum B), so "already in this topic" means the same thing wherever the question came from.
 */
export function buildQuestionContentKey(content: QuestionContent): string {
  const choiceTexts = content.type === 'multiple' ? (content.choices ?? []).map((choice) => normalize(choice.choiceText)).sort() : [];
  return JSON.stringify([content.type, normalize(content.question), choiceTexts]);
}

/**
 * The questions whose content is not yet held, in order. A question repeated in the list is kept once (the first one). `held` is the set of
 * keys the topic already has. Used by the Excel preview and by the write, so both skip exactly the same questions.
 */
export function pickNewQuestions<Question extends QuestionContent>(questions: readonly Question[], held: ReadonlySet<string>): { fresh: Question[]; skipped: number } {
  const seen = new Set(held);
  const fresh: Question[] = [];
  for (const question of questions) {
    const key = buildQuestionContentKey(question);
    if (seen.has(key)) continue;
    seen.add(key);
    fresh.push(question);
  }
  return { fresh, skipped: questions.length - fresh.length };
}
