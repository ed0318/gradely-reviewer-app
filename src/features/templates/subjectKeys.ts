import { TEMPLATE_ID_PREFIX } from './templateIds';
import type { BoardExam, TemplateLevel } from './templateTypes';

/**
 * The key of a subject's topics: the level's prefix, the board for a board exam, and the subject's name in lower case
 * with each run of characters that is not a letter or digit as one hyphen (`'hs-mathematics'`,
 * `'co-mathematics-in-the-modern-world'`, `'bd-let-general-education'`). Every topic template's id starts with it.
 * It is never stored: a topic keeps only its template's id. `scripts/refile-legacy-templates.mjs` and the content
 * lint repeat this rule, and a test holds all three to the same keys.
 */
export function toSubjectKey(level: TemplateLevel, subject: string, board: BoardExam | null): string {
  const slug = subject
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const boardPart = level === 'board_exam' && board ? `${board}-` : '';
  return `${TEMPLATE_ID_PREFIX[level]}${boardPart}${slug}`;
}
