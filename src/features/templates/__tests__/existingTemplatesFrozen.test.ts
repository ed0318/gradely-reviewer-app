import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { listTemplatesOfLevel } from '../templateCatalog';
import type { Template, TemplateItem } from '../templateTypes';

/**
 * AC9 of the per-grade spec: the 138 sets and 2,759 questions that shipped before grades are frozen, because topics
 * imported from them keep their ids (`template_item_id`). `existingTemplatesFrozen.json` was generated once, before the
 * `grades` migration: a short sha-256 of each item's content (type, competency, question, choices, answer) and of each
 * set's identity (id, level, board, subject, key, title, order, version, item ids). `grades` is not in the hash: it moved
 * to a range on purpose, and a later pass may narrow it. New sets and new questions are not in the list; they may be added.
 * A deliberate fix to an old question (a failed web check) changes its hash on purpose: regenerate that entry in the same change.
 */
type FrozenList = { sets: Record<string, string>; items: Record<string, string> };

const frozen = JSON.parse(readFileSync(fileURLToPath(new URL('./existingTemplatesFrozen.json', import.meta.url)), 'utf8')) as FrozenList;

const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 16);
const hashItem = (item: TemplateItem) => hash([item.type, item.competency, item.question, item.choices?.map((choice) => [choice.text, choice.isCorrect]) ?? null, item.answerIsTrue ?? null]);
const hashSet = (set: Template) => hash([set.id, set.level, set.board, set.subject, set.subjectKey, set.title, set.order, set.version, set.items.map((item) => item.id)]);

const sets = (['elementary', 'high_school', 'college', 'board_exam'] as const).flatMap((level) => listTemplatesOfLevel(level));
const itemsById = new Map(sets.flatMap((set) => set.items).map((item) => [item.id, item]));
const setsById = new Map(sets.map((set) => [set.id, set]));

describe('the sets that shipped before grades (AC9)', () => {
  it('lists 138 sets and 2,759 questions', () => {
    expect(Object.keys(frozen.sets)).toHaveLength(138);
    expect(Object.keys(frozen.items)).toHaveLength(2759);
  });

  it('still holds every old set with the same id, title, order, version and question ids', () => {
    for (const [id, expected] of Object.entries(frozen.sets)) {
      const set = setsById.get(id);
      expect(set, id).toBeDefined();
      expect(hashSet(set as Template), id).toBe(expected);
    }
  });

  it('still holds every old question with the same id and content', () => {
    for (const [id, expected] of Object.entries(frozen.items)) {
      const item = itemsById.get(id);
      expect(item, id).toBeDefined();
      expect(hashItem(item as TemplateItem), id).toBe(expected);
    }
  });

  it('has no old set id that looks like a grade set id (-g<N> or -g<N>-<n>)', () => {
    for (const id of Object.keys(frozen.sets)) expect(id, id).not.toMatch(/-g\d+(-\d+)?$/);
  });
});
