import { describe, expect, it } from 'vitest';
import { firstStepNotDone, TOUR_LENGTH, TOUR_STEPS, type TourProgress } from '../steps';

const progress = (overrides: Partial<TourProgress> = {}): TourProgress => ({ topicCount: 0, questionCount: 0, examCount: 0, ...overrides });

describe('the eight steps', () => {
  it('are eight, each with a title, a why and something to do', () => {
    expect(TOUR_LENGTH).toBe(8);
    for (const step of TOUR_STEPS) {
      expect(step.title.length).toBeGreaterThan(0);
      expect(step.why.length).toBeGreaterThan(0);
      expect(step.todo.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('light up only the three buttons, each with a hint, and have no video', () => {
    const lit = TOUR_STEPS.filter((step) => step.target).map((step) => [step.title, step.target]);
    expect(lit).toEqual([
      ['Topics and questions', 'topics.new'],
      ['New exam and points', 'exams.new'],
      ['Study goals', 'settings.studyGoals'],
    ]);
    for (const step of TOUR_STEPS) expect(!!step.hint).toBe(!!step.target);
    for (const step of TOUR_STEPS) expect(step).not.toHaveProperty('video');
  });

  it('open Settings for study goals and a tab for every other step', () => {
    expect(TOUR_STEPS.map((step) => step.place.href)).toEqual([
      '/(tabs)',
      '/(tabs)/topics',
      '/(tabs)/exams',
      '/(tabs)/exams',
      '/(tabs)/topics',
      '/(tabs)/progress',
      '/settings',
      '/(tabs)/points',
    ]);
  });

  it('say that an exam costs 0.25 point per item, and that points are taken when it is made', () => {
    const exam = TOUR_STEPS[2];
    expect(exam.why).toContain('0.25 point');
    expect(exam.hint?.body).toContain('when the exam is made');
  });
});

describe('the Done ticks', () => {
  it('tick topics and questions together, and exams, and nothing else', () => {
    const [home, topics, exam, ...rest] = TOUR_STEPS;
    expect(home.done).toBeUndefined();
    expect(rest.every((step) => step.done === undefined)).toBe(true);
    expect(topics.done?.(progress({ topicCount: 1 }))).toBe(false);
    expect(topics.done?.(progress({ questionCount: 3 }))).toBe(false);
    expect(topics.done?.(progress({ topicCount: 1, questionCount: 3 }))).toBe(true);
    expect(exam.done?.(progress())).toBe(false);
    expect(exam.done?.(progress({ examCount: 1 }))).toBe(true);
  });
});

describe('where Take the tour starts', () => {
  it('is Home when neither tick is earned', () => {
    expect(firstStepNotDone(progress())).toBe(0);
    // A topic with no question yet earns nothing.
    expect(firstStepNotDone(progress({ topicCount: 1 }))).toBe(0);
  });

  it('is Topics when only an exam is left on the phone', () => {
    expect(firstStepNotDone(progress({ examCount: 1 }))).toBe(1);
  });

  it('is New exam once topics and questions exist but no exam', () => {
    expect(firstStepNotDone(progress({ topicCount: 2, questionCount: 5 }))).toBe(2);
  });

  it('is Take, results and retake once both are earned', () => {
    expect(firstStepNotDone(progress({ topicCount: 2, questionCount: 5, examCount: 1 }))).toBe(3);
  });
});
