import { BOARD_SUBJECTS } from './levelSubjects';
import { TEMPLATE_ID_PREFIX } from './templateIds';
import type { BoardExam, TemplateLevel } from './templateTypes';

/**
 * The key of a subject's topics: the level's prefix, the board for a board exam, and the subject's name in lower case
 * with each run of characters that is not a letter or digit as one hyphen (`'hs-mathematics'`,
 * `'co-mathematics-in-the-modern-world'`, `'bd-let-general-education'`). A board subject with a short `slug` in
 * `BOARD_SUBJECTS` uses it instead (`'bd-cpale-far'`). Every topic template's id starts with the key.
 * It is never stored: a topic keeps only its template's id. `scripts/templateSubjectKeys.mjs` repeats this rule for
 * the content lint and the refile script, and a test holds both to the same keys.
 */
export function toSubjectKey(level: TemplateLevel, subject: string, board: BoardExam | null): string {
  const shortSlug = level === 'board_exam' && board ? BOARD_SUBJECTS[board].find((entry) => entry.name === subject)?.slug : undefined;
  const slug =
    shortSlug ??
    subject
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  const boardPart = level === 'board_exam' && board ? `${board}-` : '';
  return `${TEMPLATE_ID_PREFIX[level]}${boardPart}${slug}`;
}
