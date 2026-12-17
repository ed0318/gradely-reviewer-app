import type { Migration } from './migration';

/**
 * Topic templates (Phase C, D-C1; Ed OK'd 18 Dec).
 *
 * - `topics.template_id`: the bundled template a topic was imported from (`'hs-mathematics'`). Null: the
 *   person's own topic. A topic with one cannot be deleted (only the level reset, the hand-over erase, the
 *   account delete and a backup restore remove it).
 * - `topic_questions.template_item_id`: the template item a question was copied from (`'hs-math-0042'`).
 *   Null: the person's own question, editable and deletable as always. With one, the question is locked.
 *
 * Two partial unique indexes hold only template rows, so own topics and questions never enter them:
 * - `topics__template_id`: one topic per template, so a second import tops up the first instead of making a
 *   copy that could never be deleted. It is also the index the "already imported?" lookup reads.
 * - `topic_questions__topic_template_item`: an item is in its topic at most once.
 *
 * Additive only: two nullable columns, no row changes, no table rebuilt. A backup from before this step has
 * neither column, and a restore fills a missing column with its default (null), so it needs no transform.
 */
export const topicTemplates: Migration = {
  version: 7,
  sql: `
ALTER TABLE topics ADD COLUMN template_id TEXT CHECK (template_id IS NULL OR length(template_id) BETWEEN 1 AND 64);
ALTER TABLE topic_questions ADD COLUMN template_item_id TEXT CHECK (template_item_id IS NULL OR length(template_item_id) BETWEEN 1 AND 64);

CREATE UNIQUE INDEX topics__template_id ON topics(template_id) WHERE template_id IS NOT NULL;
CREATE UNIQUE INDEX topic_questions__topic_template_item ON topic_questions(topic_id, template_item_id) WHERE template_item_id IS NOT NULL;
`,
};
