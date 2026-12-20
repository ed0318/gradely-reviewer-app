import { describe, expect, it } from 'vitest';
import { buildQuestionContentKey, pickNewQuestions } from '../questionContentKey';

const multiple = (question: string, texts: string[]) => ({ type: 'multiple', question, choices: texts.map((choiceText) => ({ choiceText })) });

describe('buildQuestionContentKey', () => {
  it('ignores outer spaces, runs of spaces and choice order, but not capitals or punctuation', () => {
    const key = buildQuestionContentKey(multiple('What is 2 + 2?', ['4', '5', '6', '7']));
    expect(buildQuestionContentKey(multiple('  What is 2  +   2? ', [' 7', '6 ', '5', '4']))).toBe(key);
    expect(buildQuestionContentKey(multiple('what is 2 + 2?', ['4', '5', '6', '7']))).not.toBe(key);
    expect(buildQuestionContentKey(multiple('What is 2 + 2', ['4', '5', '6', '7']))).not.toBe(key);
    expect(buildQuestionContentKey(multiple('What is 2 + 2?', ['4', '5', '6', '8']))).not.toBe(key);
  });

  it('compares true or false, identification and essay by type and wording only', () => {
    expect(buildQuestionContentKey({ type: 'truefalse', question: 'A.' })).toBe(buildQuestionContentKey({ type: 'truefalse', question: ' A. ', choices: [{ choiceText: 'x' }] }));
    expect(buildQuestionContentKey({ type: 'truefalse', question: 'A.' })).not.toBe(buildQuestionContentKey({ type: 'identification', question: 'A.' }));
  });

  it('cannot give one key to different content, even when a choice holds the separators', () => {
    expect(buildQuestionContentKey(multiple('Q', ['a","b']))).not.toBe(buildQuestionContentKey(multiple('Q', ['a', 'b'])));
    expect(buildQuestionContentKey(multiple('Q', ['a', 'b']))).not.toBe(buildQuestionContentKey(multiple('Q a', ['b'])));
  });
});

describe('pickNewQuestions', () => {
  it('drops what is held and later repeats, keeps the first of a repeat, and counts what it left out', () => {
    const held = new Set([buildQuestionContentKey({ type: 'truefalse', question: 'Held.' })]);
    const questions = [
      { type: 'truefalse', question: 'Held.' },
      { type: 'truefalse', question: 'New.' },
      { type: 'truefalse', question: ' New. ' },
      { type: 'identification', question: 'New.' },
    ];
    const { fresh, skipped } = pickNewQuestions(questions, held);
    expect(fresh).toEqual([questions[1], questions[3]]);
    expect(skipped).toBe(2);
  });
});
