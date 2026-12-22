import { beforeEach, describe, expect, it } from 'vitest';
import { insertImportedQuestions } from '@/db/repositories/questionImport';
import { listQuestionsByTopic } from '@/db/repositories/questions';
import { listQuestionContentKeysInTopic } from '@/db/repositories/questionContents';
import { insertTemplateQuestions } from '@/db/repositories/templateQuestionImport';
import { insertTopic, listSectionDirections } from '@/db/repositories/topics';
import { buildTopic } from '@/db/testing/fixtures';
import { openMigratedMemoryDatabase, type TestDatabase } from '@/db/testing/memoryDatabase';
import { findSubjectTemplates } from '@/features/templates/templateCatalog';
import { buildTemplateItemKey, toQuestionDraft } from '@/features/templates/templateQuestions';
import { parseQuestionFile } from '../questionSheet';
import { buildTopicWorkbook } from '../questionSheetWriter';
import { toTopicQuestions } from '../toTopicQuestions';
import { keepOriginalMathematicsSets } from '@/testing/originalMathematicsSets';

/** Sharing a topic (Addendum C): template questions are exported like any others and import into another topic, on another phone, whole. */
let nextId = 0;
const makeId = () => `id-${(nextId += 1)}`;
const NOW = 1_800_000_000_000;

describe('template questions through Excel export and import', () => {
  let phoneA: TestDatabase;
  let phoneB: TestDatabase;
  beforeEach(async () => {
    nextId = 0;
    phoneA = await openMigratedMemoryDatabase();
    phoneB = await openMigratedMemoryDatabase();
    await insertTopic(phoneA, buildTopic({ id: 'topic-a' }));
    await insertTopic(phoneB, buildTopic({ id: 'topic-b' }));
  });

  it('arrive in the other topic with the same questions, choices, correct answers and points, and show as already in', async () => {
    const items = keepOriginalMathematicsSets(findSubjectTemplates('hs-mathematics', null)?.templates ?? []).flatMap((template) => template.items);
    await insertTemplateQuestions(phoneA, 'topic-a', items.map((item) => toQuestionDraft(item, 'topic-a', makeId)), NOW);

    const exported = await listQuestionsByTopic(phoneA, 'topic-a', { limit: 500, offset: 0 });
    const file = buildTopicWorkbook({ questions: exported, directions: await listSectionDirections(phoneA, 'topic-a') });
    const parsed = parseQuestionFile(file);
    expect(parsed.issues).toEqual([]);
    expect(parsed.questions).toHaveLength(60);

    const result = await insertImportedQuestions(phoneB, 'topic-b', toTopicQuestions(parsed.questions, 'topic-b', makeId), parsed.directions, makeId, NOW);
    expect(result).toEqual({ status: 'imported', count: 60 });
    const received = await listQuestionsByTopic(phoneB, 'topic-b', { limit: 500, offset: 0 });

    const shape = (question: (typeof exported)[number]) => ({
      type: question.type,
      question: question.question,
      point: question.point,
      key: question.type === 'multiple' ? question.choices.map((choice) => [choice.choiceText, choice.isCorrect]) : question.type === 'truefalse' ? question.answerIsTrue : null,
    });
    expect(received.map(shape)).toEqual(exported.map(shape));

    const held = new Set(await listQuestionContentKeysInTopic(phoneB, 'topic-b'));
    expect(items.every((item) => held.has(buildTemplateItemKey(item)))).toBe(true);
    expect(await insertTemplateQuestions(phoneB, 'topic-b', items.map((item) => toQuestionDraft(item, 'topic-b', makeId)), NOW + 1)).toEqual({ status: 'imported', count: 0 });
  });
});
