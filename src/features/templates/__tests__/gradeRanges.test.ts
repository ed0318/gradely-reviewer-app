import { describe, expect, it } from 'vitest';
import { isGradeInRange, isSchoolGrade, parseGradeSpan } from '../gradeRanges';

describe('isGradeInRange', () => {
  it('counts both ends of a span and nothing outside it', () => {
    const span = { from: 4 as const, to: 6 as const };
    expect(isGradeInRange(4, span)).toBe(true);
    expect(isGradeInRange(5, span)).toBe(true);
    expect(isGradeInRange(6, span)).toBe(true);
    expect(isGradeInRange(3, span)).toBe(false);
    expect(isGradeInRange(7, span)).toBe(false);
  });

  it('reads a single grade as a range of one, and no range as no grade', () => {
    expect(isGradeInRange(5, { from: 5, to: 5 })).toBe(true);
    expect(isGradeInRange(6, { from: 5, to: 5 })).toBe(false);
    expect(isGradeInRange(5, null)).toBe(false);
  });
});

describe('parseGradeSpan', () => {
  it('turns the three old spans into ranges and null into null', () => {
    expect(parseGradeSpan('Grades 4 to 6')).toEqual({ from: 4, to: 6 });
    expect(parseGradeSpan('Grades 7 to 10')).toEqual({ from: 7, to: 10 });
    expect(parseGradeSpan('Grades 11 to 12')).toEqual({ from: 11, to: 12 });
    expect(parseGradeSpan(null)).toBeNull();
  });

  it('refuses text it does not know instead of returning null', () => {
    expect(() => parseGradeSpan('Grade 5')).toThrow(RangeError);
    expect(() => parseGradeSpan('Grades 6 to 4')).toThrow(RangeError);
    expect(() => parseGradeSpan('Grades 0 to 3')).toThrow(RangeError);
    expect(() => parseGradeSpan('Grades 11 to 13')).toThrow(RangeError);
  });
});

describe('isSchoolGrade', () => {
  it('accepts 1 to 12 and rejects 0, 13, 5.5 and the text "5"', () => {
    for (let grade = 1; grade <= 12; grade += 1) expect(isSchoolGrade(grade), String(grade)).toBe(true);
    for (const value of [0, 13, 5.5, '5', null, undefined, Number.NaN]) expect(isSchoolGrade(value), String(value)).toBe(false);
  });
});
