import { describe, expect, it } from 'vitest';
import { describeBiggestType, describeCountsLine, describeQuestionBars, formatCountsLine, formatDatabaseSize } from '../dataSummaryView';

const NONE = { questionCount: 0, questionsByType: { multiple: 0, truefalse: 0, identification: 0, essay: 0 } };
const SOME = { questionCount: 20, questionsByType: { multiple: 12, truefalse: 5, identification: 3, essay: 0 } };

describe('formatDatabaseSize', () => {
  it('uses KB under a megabyte and MB with two decimals from there', () => {
    expect(formatDatabaseSize(122_880)).toBe('120 KB');
    expect(formatDatabaseSize(1_048_575)).toBe('1024 KB');
    expect(formatDatabaseSize(1_048_576)).toBe('1.00 MB');
    expect(formatDatabaseSize(1_310_720)).toBe('1.25 MB');
  });

  it('never says 0 KB', () => {
    expect(formatDatabaseSize(0)).toBe('1 KB');
    expect(formatDatabaseSize(100)).toBe('1 KB');
  });
});

describe('the Settings row', () => {
  const counts = { topicCount: 3, questionCount: 42, examCount: 5 };

  it('reads "3 · 42 · 5" and, for a screen reader, "3 topics, 42 questions, 5 exams"', () => {
    expect(formatCountsLine(counts)).toBe('3 · 42 · 5');
    expect(describeCountsLine(counts)).toBe('3 topics, 42 questions, 5 exams');
  });

  it('says "1 topic" and "0 exams" correctly', () => {
    expect(describeCountsLine({ topicCount: 1, questionCount: 1, examCount: 0 })).toBe('1 topic, 1 question, 0 exams');
  });
});

describe('describeQuestionBars', () => {
  it('has one bar per question type, in the editor order, with its share and its number', () => {
    expect(describeQuestionBars(SOME)).toEqual([
      { type: 'multiple', label: 'Multiple choice', fraction: 0.6, valueLabel: '12' },
      { type: 'truefalse', label: 'True or false', fraction: 0.25, valueLabel: '5' },
      { type: 'identification', label: 'Identification', fraction: 0.15, valueLabel: '3' },
      { type: 'essay', label: 'Essay', fraction: 0, valueLabel: '0' },
    ]);
  });

  it('has empty bars with a zero each on an empty phone, never a division by zero', () => {
    const bars = describeQuestionBars(NONE);
    expect(bars.map((bar) => bar.fraction)).toEqual([0, 0, 0, 0]);
    expect(bars.map((bar) => bar.valueLabel)).toEqual(['0', '0', '0', '0']);
  });
});

describe('describeBiggestType', () => {
  it('names the type with the most questions, lower case, after its count', () => {
    expect(describeBiggestType(SOME)).toBe('12 multiple choice');
    expect(describeBiggestType({ questionCount: 4, questionsByType: { multiple: 0, truefalse: 1, identification: 3, essay: 0 } })).toBe('3 identification');
  });

  it('takes the first listed type on a tie, and says nothing when there are no questions', () => {
    expect(describeBiggestType({ questionCount: 4, questionsByType: { multiple: 0, truefalse: 2, identification: 0, essay: 2 } })).toBe('2 true or false');
    expect(describeBiggestType(NONE)).toBeNull();
  });
});
