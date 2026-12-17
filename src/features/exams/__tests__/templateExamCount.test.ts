import { describe, expect, it } from 'vitest';
import { clampTemplateExamCount, findTemplateExamBounds, TEMPLATE_EXAM_DEFAULT_ITEMS } from '../templateExamCount';

describe('findTemplateExamBounds', () => {
  it('offers 15 to 50 when the topic has 50 or more', () => {
    expect(findTemplateExamBounds(60)).toEqual({ min: 15, max: 50, isAll: false });
    expect(findTemplateExamBounds(50)).toEqual({ min: 15, max: 50, isAll: false });
  });

  it('stops at what the topic has between 15 and 50', () => {
    expect(findTemplateExamBounds(15)).toEqual({ min: 15, max: 15, isAll: false });
    expect(findTemplateExamBounds(32)).toEqual({ min: 15, max: 32, isAll: false });
  });

  it('makes the exam all of them under 15, with nothing to pick', () => {
    expect(findTemplateExamBounds(14)).toEqual({ min: 14, max: 14, isAll: true });
    expect(findTemplateExamBounds(1)).toEqual({ min: 1, max: 1, isAll: true });
    expect(findTemplateExamBounds(0)).toEqual({ min: 0, max: 0, isAll: true });
  });
});

describe('clampTemplateExamCount', () => {
  it('cannot go to 14 or 51', () => {
    expect(clampTemplateExamCount(14, 60)).toBe(15);
    expect(clampTemplateExamCount(51, 60)).toBe(50);
    expect(clampTemplateExamCount(0, 60)).toBe(15);
  });

  it('keeps a count inside the range as it is, whole', () => {
    expect(clampTemplateExamCount(20, 60)).toBe(20);
    expect(clampTemplateExamCount(33.9, 60)).toBe(33);
  });

  it('never exceeds the pool', () => {
    expect(clampTemplateExamCount(50, 22)).toBe(22);
    expect(clampTemplateExamCount(20, 9)).toBe(9);
  });

  it('falls back to the default for a number that is not one', () => {
    expect(clampTemplateExamCount(Number.NaN, 60)).toBe(TEMPLATE_EXAM_DEFAULT_ITEMS);
  });
});
