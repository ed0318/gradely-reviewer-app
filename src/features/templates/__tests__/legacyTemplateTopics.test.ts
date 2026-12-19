import { describe, expect, it } from 'vitest';
import { getTopic, deleteTopic } from '@/db/repositories/topics';
import { listQuestionIdsByTopic } from '@/db/repositories/questions';
import { listImportedTemplateIds, importTemplateItems, findImportedTemplateTopic, type TemplateQuestionDraft } from '@/db/repositories/templateImport';
import { TemplateContentLockedError } from '@/db/repositories/templateContentLock';
import { openMigratedMemoryDatabase } from '@/db/testing/memoryDatabase';
import { findTemplateExamBounds } from '@/features/exams/templateExamCount';
import { LEGACY_TEMPLATE_IDS } from '../legacyTemplateIds';
import { findTemplate, listTopicsOfSubject } from '../templateCatalog';
import { selectItemsById, toQuestionDraft } from '../templateQuestions';

const NOW = 1_800_000_000_000;
const OLD_TEMPLATE_ID = 'hs-mathematics';

/** A phone that imported "High School Mathematics" on 18 Dec: 60 locked questions under the old id. */
function buildOldDrafts(): TemplateQuestionDraft[] {
  return Array.from({ length: 60 }, (_, index) => {
    const n = String(index + 1).padStart(4, '0');
    return { id: `old-q-${n}`, topicId: '', question: `Old statement ${n}.`, point: 1, sortingOrder: 0, type: 'truefalse', answerIsTrue: true, templateItemId: `${OLD_TEMPLATE_ID}-${n}` };
  });
}

async function openWithOldTopic() {
  const database = await openMigratedMemoryDatabase();
  await importTemplateItems(database, OLD_TEMPLATE_ID, { id: 'old-topic', title: 'High School Mathematics', subjectLabel: 'Mathematics', generalDirections: '' }, buildOldDrafts(), NOW);
  return database;
}

describe('an old topic from a 60-item template (spec C6, D11)', () => {
  it('is no longer in the catalogue, and nothing in the catalogue reuses its id', () => {
    expect(findTemplate(OLD_TEMPLATE_ID)).toBeNull();
    expect(LEGACY_TEMPLATE_IDS).toContain(OLD_TEMPLATE_ID);
    expect(listTopicsOfSubject('hs-mathematics').map((topic) => topic.id)).not.toContain(OLD_TEMPLATE_ID);
  });

  it('keeps its 60 locked questions and still cannot be deleted', async () => {
    const database = await openWithOldTopic();
    expect(await getTopic(database, 'old-topic')).toMatchObject({ templateId: OLD_TEMPLATE_ID });
    expect(await listQuestionIdsByTopic(database, 'old-topic')).toHaveLength(60);
    expect((await findImportedTemplateTopic(database, OLD_TEMPLATE_ID))?.templateItemIds).toHaveLength(60);
    await expect(deleteTopic(database, 'old-topic')).rejects.toBeInstanceOf(TemplateContentLockedError);
    // An exam from it draws from 60 questions: the stepper offers 15 to 50, as before.
    expect(findTemplateExamBounds(60)).toEqual({ min: 15, max: 50, isAll: false });
  });

  it('is not marked "Added" on any new topic, and a new topic of the same subject imports beside it', async () => {
    const database = await openWithOldTopic();
    const topics = listTopicsOfSubject('hs-mathematics');
    const ids = topics.map((topic) => topic.id);
    expect(await listImportedTemplateIds(database, ids)).toEqual([]);

    const template = findTemplate(ids[0]);
    if (!template) throw new Error('No first topic');
    const drafts = selectItemsById(template, new Set(template.items.map((item) => item.id))).map((item, index) => toQuestionDraft(item, 'new-topic', () => `new-${index}-${Math.random()}`));
    const result = await importTemplateItems(database, template.id, { id: 'new-topic', title: template.title, subjectLabel: template.subject, generalDirections: '' }, drafts, NOW + 1);

    expect(result).toMatchObject({ isNewTopic: true, added: template.items.length });
    expect(await listImportedTemplateIds(database, ids)).toEqual([template.id]);
    expect(await listQuestionIdsByTopic(database, 'old-topic')).toHaveLength(60);
    expect(await getTopic(database, 'new-topic')).toMatchObject({ title: template.title, templateId: template.id });
  });
});

describe('listImportedTemplateIds', () => {
  it('answers an empty list for no ids, and only the ids that have a topic', async () => {
    const database = await openWithOldTopic();
    expect(await listImportedTemplateIds(database, [])).toEqual([]);
    expect(await listImportedTemplateIds(database, ['hs-mathematics', 'hs-science-living-things-and-life-processes'])).toEqual(['hs-mathematics']);
  });
});
