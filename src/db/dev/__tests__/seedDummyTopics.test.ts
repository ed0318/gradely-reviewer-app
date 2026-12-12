import { describe, expect, it } from 'vitest';
import { findQuestionProblem } from '@/features/questions/questionRules';
import { countQuestionsByTypeWithTotal } from '../../repositories/questionCountReads';
import { listQuestionsPage } from '../../repositories/questionList';
import { listTopicsPage } from '../../repositories/topics';
import { openMigratedMemoryDatabase } from '../../testing/memoryDatabase';
import { buildDummyTopics } from '../dummyTopicData';
import { seedDummyTopic } from '../seedDummyTopics';

describe('dummy topic seed (dev only)', () => {
  it('has 200 topics: the mockup\'s three, 196 catalog topics, and the 500-question topic last', () => {
    const topics = buildDummyTopics();
    expect(topics).toHaveLength(200);
    expect(topics.slice(0, 3).map((topic) => topic.title)).toEqual(['Civil Service — Numerical', 'LET Gen Ed — English', 'Pharmacology']);
    expect(topics[199].title).toBe('Stress test — 500 questions');
    expect(topics[199].questions).toHaveLength(500);
    for (const topic of [...topics.slice(0, 3), topics[199]]) {
      expect(new Set(topic.questions.map((question) => question.type))).toEqual(new Set(['multiple', 'truefalse', 'identification', 'essay']));
    }
  });

  it('is valid by the editor\'s own rules, in section order, with unique ids', () => {
    const rank = { multiple: 0, truefalse: 1, identification: 2, essay: 3 };
    const seenIds = new Set<string>();
    for (const topic of buildDummyTopics()) {
      topic.questions.forEach((question, index) => {
        expect(findQuestionProblem(question), `${topic.id} ${question.id}`).toBeNull();
        expect(question.sortingOrder).toBe(index);
        if (index > 0) expect(rank[question.type]).toBeGreaterThanOrEqual(rank[topic.questions[index - 1].type]);
        expect(seenIds.has(question.id)).toBe(false);
        seenIds.add(question.id);
        if (question.type === 'multiple') for (const choice of question.choices) expect(seenIds.has(choice.id)).toBe(false);
      });
    }
  });

  it('writes all 200 through the repositories, once, and skips a topic that is already there', async () => {
    const database = await openMigratedMemoryDatabase();
    const topics = buildDummyTopics();
    const written: boolean[] = [];
    for (const [index, topic] of topics.entries()) written.push(await seedDummyTopic(database, topic, 1_000_000 - index * 60));
    expect(written.every(Boolean)).toBe(true);
    expect(written).toHaveLength(200);
    for (const topic of [topics[0], topics[57], topics[199]]) expect(await seedDummyTopic(database, topic, 9_999_999)).toBe(false);

    const listed = await listTopicsPage(database, { limit: 250, offset: 0 });
    expect(listed).toHaveLength(200);
    expect(listed.map((topic) => [topic.title, topic.questionCount])).toEqual(topics.map((topic) => [topic.title, topic.questions.length]));
    const { matching: counts } = await countQuestionsByTypeWithTotal(database, 'dev-seed-stress-500');
    expect(counts.multiple + counts.truefalse + counts.identification + counts.essay).toBe(500);
    const firstPage = await listQuestionsPage(database, 'dev-seed-civil-service', { search: '', limit: 5, offset: 0 });
    expect(firstPage[0].question.question).toBe('If 3x + 5 = 20, what is the value of x?');
  });
});
