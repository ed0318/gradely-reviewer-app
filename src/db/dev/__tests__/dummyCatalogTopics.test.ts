import { describe, expect, it } from 'vitest';
import { findQuestionProblem } from '@/features/questions/questionRules';
import { buildCatalogTopics } from '../dummyCatalogTopics';
import { buildDummyTopics } from '../dummyTopicData';

describe('dummy catalog topics (dev only)', () => {
  const catalog = buildCatalogTopics();

  it('builds 196 topics, 200 with the four that were there', () => {
    expect(catalog).toHaveLength(196);
    expect(buildDummyTopics()).toHaveLength(200);
  });

  it('gives every topic a unique id and title, a subject and 5 to 40 questions', () => {
    const all = buildDummyTopics();
    expect(new Set(all.map((topic) => topic.id)).size).toBe(200);
    expect(new Set(all.map((topic) => topic.title)).size).toBe(200);
    for (const topic of catalog) {
      expect(topic.subjectLabel.trim(), topic.id).not.toBe('');
      expect(topic.questions.length, topic.id).toBeGreaterThanOrEqual(5);
      expect(topic.questions.length, topic.id).toBeLessThanOrEqual(40);
    }
  });

  it('passes the question editor\'s own rules, with unique question and choice ids', () => {
    const ids = new Set<string>();
    for (const topic of buildDummyTopics()) {
      for (const question of topic.questions) {
        expect(findQuestionProblem(question), `${topic.id} ${question.id}`).toBeNull();
        expect(ids.has(question.id), question.id).toBe(false);
        ids.add(question.id);
        if (question.type === 'multiple') for (const choice of question.choices) ids.add(choice.id);
      }
    }
  });

  it('mixes the question types: longer topics have all four, and every type shows up across the catalog', () => {
    const typesIn = (questions: ReadonlyArray<{ type: string }>) => new Set(questions.map((question) => question.type));
    const longer = catalog.filter((topic) => topic.questions.length >= 20);
    expect(longer.length).toBeGreaterThan(40);
    for (const topic of longer) expect(typesIn(topic.questions), topic.id).toEqual(new Set(['multiple', 'truefalse', 'identification', 'essay']));
    expect(typesIn(catalog.flatMap((topic) => topic.questions))).toEqual(new Set(['multiple', 'truefalse', 'identification', 'essay']));
  });

  it('puts exactly one correct choice on every multiple-choice question, with no repeated choice text', () => {
    for (const topic of catalog) {
      for (const question of topic.questions) {
        if (question.type !== 'multiple') continue;
        expect(question.choices.filter((choice) => choice.isCorrect), question.id).toHaveLength(1);
        expect(new Set(question.choices.map((choice) => choice.choiceText)).size, question.id).toBe(question.choices.length);
      }
    }
  });

  it('is repeatable: the same topics every time', () => {
    expect(buildCatalogTopics()).toEqual(catalog);
    expect(buildDummyTopics()).toEqual(buildDummyTopics());
  });

  it('starts with a mix of subjects, so the newest topics are not all alike', () => {
    expect(new Set(catalog.slice(0, 14).map((topic) => topic.subjectLabel)).size).toBeGreaterThan(8);
  });
});
