import { describe, expect, it } from 'vitest';
import { NEXT_QUESTION_SWAP_PARAM } from '../nextQuestionPlan';
import { questionScreenAnimation } from '../questionScreenAnimation';

describe('questionScreenAnimation (R-7: Next question does not slide on every question)', () => {
  it('slides in when the editor is opened from the topic', () => {
    expect(questionScreenAnimation({ id: 'q1' } as { swap?: unknown })).toBe('slide_from_right');
    expect(questionScreenAnimation(undefined)).toBe('slide_from_right');
  });

  it('does not slide when it is the swap from Next question', () => {
    expect(questionScreenAnimation({ id: 'q2', swap: NEXT_QUESTION_SWAP_PARAM } as { swap?: unknown })).toBe('none');
  });
});
