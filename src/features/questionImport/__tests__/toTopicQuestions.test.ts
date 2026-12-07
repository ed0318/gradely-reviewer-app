import { describe, expect, it } from 'vitest';
import { findQuestionProblem } from '@/features/questions/questionRules';
import { toTopicQuestions } from '../toTopicQuestions';
import { parseQuestionFile, parseQuestionText, type ImportedQuestion } from '../questionSheet';
import { PARITY_CORPUS } from './fixtures/gradelyAppParityCorpus';

const counter = () => {
  let next = 0;
  return () => `id-${(next += 1)}`;
};

const multiple: ImportedQuestion = { type: 'multiple', prompt: 'What is 3/4 + 1/8?', points: 2, choices: ['4/12', '7/8', '1', '5/8'], answer: 'B', lines: 4 };
const truefalse: ImportedQuestion = { type: 'truefalse', prompt: 'A fraction can be greater than 1.', points: 1, choices: [], answer: 'FALSE', lines: 4 };
const identification: ImportedQuestion = { type: 'identification', prompt: 'The top number.', points: 1.5, choices: [], answer: 'Numerator', lines: 4 };
const essay: ImportedQuestion = { type: 'essay', prompt: 'Explain.', points: 5, choices: [], answer: '  A guide.  ', lines: 7 };

describe('turning imported questions into topic questions', () => {
  it('maps a multiple-choice question: one choice per text, the lettered one correct', () => {
    const [question] = toTopicQuestions([multiple], 'topic-1', counter());
    expect(question).toEqual({
      id: 'id-1',
      topicId: 'topic-1',
      question: 'What is 3/4 + 1/8?',
      point: 2,
      sortingOrder: 0,
      type: 'multiple',
      choices: [
        { id: 'id-2', choiceText: '4/12', isCorrect: false },
        { id: 'id-3', choiceText: '7/8', isCorrect: true },
        { id: 'id-4', choiceText: '1', isCorrect: false },
        { id: 'id-5', choiceText: '5/8', isCorrect: false },
      ],
    });
  });

  it('maps the other three types', () => {
    const [tf, id, es] = toTopicQuestions([truefalse, identification, essay], 'topic-1', counter());
    expect(tf).toMatchObject({ type: 'truefalse', answerIsTrue: false });
    expect(id).toMatchObject({ type: 'identification', answer: 'Numerator', point: 1.5 });
    expect(es).toMatchObject({ type: 'essay', answerGuide: 'A guide.', lines: 7 });
  });

  it('turns a blank essay guide into null and TRUE into true', () => {
    const [tf, es] = toTopicQuestions([{ ...truefalse, answer: 'TRUE' }, { ...essay, answer: '' }], 'topic-1', counter());
    expect(tf).toMatchObject({ answerIsTrue: true });
    expect(es).toMatchObject({ answerGuide: null });
  });

  it('keeps sheet order and gives every question and choice its own id', () => {
    const made = toTopicQuestions([identification, multiple, truefalse], 'topic-1', counter());
    expect(made.map((question) => question.type)).toEqual(['identification', 'multiple', 'truefalse']);
    const choiceIds = made.flatMap((question) => (question.type === 'multiple' ? question.choices.map((choice) => choice.id) : []));
    const ids = [...made.map((question) => question.id), ...choiceIds];
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('leaves the placing to the repository', () => {
    expect(toTopicQuestions([multiple, essay], 'topic-1', counter()).map((question) => question.sortingOrder)).toEqual([0, 0]);
  });

  it('gives an empty list for an empty sheet', () => {
    expect(toTopicQuestions([], 'topic-1', counter())).toEqual([]);
  });

  it('makes questions the editor finds nothing wrong with, for every question in the parity corpus', () => {
    let checked = 0;
    for (const input of PARITY_CORPUS) {
      const parsed = input.kind === 'text' ? parseQuestionText(input.text) : parseQuestionFile(new Uint8Array(Buffer.from(input.base64, 'base64')));
      for (const question of toTopicQuestions(parsed.questions, 'topic-1', counter())) {
        expect(findQuestionProblem(question), `${input.name}: ${question.question}`).toBeNull();
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(50);
  });
});
