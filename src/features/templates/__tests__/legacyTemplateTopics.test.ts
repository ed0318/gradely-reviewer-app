import { describe, expect, it } from 'vitest';
import { deleteTopic, getTopic, insertTopic } from '@/db/repositories/topics';
import { listQuestionIdsByTopic } from '@/db/repositories/questions';
import { appendQuestionsBySection } from '@/db/repositories/questionImport';
import type { TopicQuestion } from '@/db/records';
import { buildTopic } from '@/db/testing/fixtures';
import { openMigratedMemoryDatabase } from '@/db/testing/memoryDatabase';
import { LEGACY_TEMPLATE_IDS } from '../legacyTemplateIds';
import { findTemplate, listTemplatesOfLevel } from '../templateCatalog';

const NOW = 1_800_000_000_000;
const OLD_TEMPLATE_ID = 'hs-mathematics';

type OldDraft = TopicQuestion;

/** A phone that imported "High School Mathematics" on 18 Dec: 60 questions under the old id. */
function buildOldDrafts(): OldDraft[] {
  return Array.from({ length: 60 }, (_, index) => {
    const n = String(index + 1).padStart(4, '0');
    return { id: `old-q-${n}`, topicId: '', question: `Old statement ${n}.`, point: 1, sortingOrder: 0, type: 'truefalse', answerIsTrue: true };
  });
}

async function openWithOldTopic() {
  const database = await openMigratedMemoryDatabase();
  // Written as the 18 Dec app wrote it: the topic carries the old template id.
  await insertTopic(database, buildTopic({ id: 'old-topic', title: 'High School Mathematics', subjectLabel: 'Mathematics', generalDirections: '', createdAt: NOW, updatedAt: NOW }));
  await appendQuestionsBySection(database, 'old-topic', buildOldDrafts());
  await database.runAsync('UPDATE topics SET template_id = ? WHERE id = ?', OLD_TEMPLATE_ID, 'old-topic');
  return database;
}

describe('an old topic from a 60-item template (spec C6, D11)', () => {
  it('is no longer in the catalogue, and nothing in the catalogue reuses its id', () => {
    expect(findTemplate(OLD_TEMPLATE_ID)).toBeNull();
    expect(LEGACY_TEMPLATE_IDS).toContain(OLD_TEMPLATE_ID);
    expect(listTemplatesOfLevel('high_school').map((template) => template.id)).not.toContain(OLD_TEMPLATE_ID);
  });

  it('keeps its 60 questions, and is an ordinary topic that can be deleted', async () => {
    const database = await openWithOldTopic();
    expect((await database.getFirstAsync<{ template_id: string }>('SELECT template_id FROM topics WHERE id = ?', 'old-topic'))?.template_id).toBe(OLD_TEMPLATE_ID);
    expect(await listQuestionIdsByTopic(database, 'old-topic')).toHaveLength(60);
    expect(await deleteTopic(database, 'old-topic')).toBe(true);
    expect(await getTopic(database, 'old-topic')).toBeNull();
  });
});
