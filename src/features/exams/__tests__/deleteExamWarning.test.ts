import { describe, expect, it } from 'vitest';
import { buildDeleteExamWarning } from '../deleteExamWarning';

describe('buildDeleteExamWarning', () => {
  it('says "All N attempts and their scores" for two or more, and that they leave Weak spots', () => {
    expect(buildDeleteExamWarning(3).cascadeItems[0]).toEqual({ label: 'All 3 attempts and their scores', detail: 'Removed. They no longer count in Weak spots.' });
  });

  it('says "The attempt and its score" for one, in the singular', () => {
    expect(buildDeleteExamWarning(1).cascadeItems[0]).toEqual({ label: 'The attempt and its score', detail: 'Removed. It no longer counts in Weak spots.' });
  });

  it('says the exam has no attempts yet, not "All 0 attempts", when only a waiting attempt exists', () => {
    expect(buildDeleteExamWarning(0).cascadeItems[0]).toEqual({ label: 'This exam', detail: 'It has no attempts yet.' });
  });

  it('always says points are not refunded, as a sentence, and what stays', () => {
    const warning = buildDeleteExamWarning(2);
    expect(warning.cascadeItems[1]).toEqual({ label: 'Points already used', detail: 'They are not refunded.' });
    expect(warning.keepItems).toEqual([{ label: 'The topic and its questions', detail: 'Stay. You can make a new exam from it anytime.' }]);
  });
});
