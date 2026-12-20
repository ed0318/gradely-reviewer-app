import { describe, expect, it } from 'vitest';
import { ENTRY_LINKS } from '../tourEntryLinks';
import { firstStepNotDone, TOUR_LENGTH, TOUR_MINUTES, TOUR_STEPS, type TourProgress } from '../steps';

const progress = (overrides: Partial<TourProgress> = {}): TourProgress => ({ topicCount: 0, questionCount: 0, examCount: 0, hasStudyGoal: false, ...overrides });

const allHints = TOUR_STEPS.flatMap((step) => step.links.flatMap((link) => [link.hint, ...(link.fallback ? [link.fallback.hint] : [])]));

describe('the twelve steps', () => {
  it('are twelve, each with a title, a why, something to do and one to three links', () => {
    expect(TOUR_LENGTH).toBe(12);
    expect(TOUR_MINUTES).toBe(8);
    for (const step of TOUR_STEPS) {
      expect(step.title.length).toBeGreaterThan(0);
      expect(step.why.length).toBeLessThanOrEqual(110);
      expect(step.todo.length).toBeGreaterThanOrEqual(2);
      expect(step.links.length).toBeGreaterThanOrEqual(1);
      expect(step.links.length).toBeLessThanOrEqual(3);
    }
  });

  it('end every chain at the final target in the spec, in order', () => {
    expect(TOUR_STEPS.map((step) => step.links[step.links.length - 1].target)).toEqual([
      'home.nextStep',
      'topics.new',
      'question.next',
      'topic.menu',
      'exams.new',
      'results.next',
      'topic.flashcards',
      'progress.scores',
      'settings.studyGoals',
      'settings.backup',
      'points.buy',
      'points.send',
    ]);
  });

  it('give a fallback to every link that opens a list row, to the header New pills (an empty tab shows only the button in its content), and to flashcards', () => {
    const withFallback = TOUR_STEPS.flatMap((step) => step.links.filter((link) => link.fallback).map((link) => [step.title, link.target, link.fallback?.target]));
    expect(withFallback).toEqual([
      ['Home', 'home.nextStep', 'home.start'],
      ['Topics', 'topics.new', 'topics.emptyNew'],
      ['Questions', 'topics.firstRow', 'topics.emptyNew'],
      ['Questions', 'topic.addQuestion', 'topic.writeQuestion'],
      ['Import from Excel', 'topics.firstRow', 'topics.emptyNew'],
      ['Import from Excel', 'topic.menu', 'topic.importExcel'],
      ['New exam', 'exams.new', 'exams.emptyNew'],
      ['Take and retake', 'exams.firstRow', 'exams.emptyNew'],
      ['Take and retake', 'results.next', 'results.retake'],
      ['Flashcards', 'topics.firstRow', 'topics.emptyNew'],
      ['Flashcards', 'topic.flashcards', 'topic.writeQuestion'],
      ['Progress', 'progress.scores', 'progress.newExam'],
    ]);
  });

  it('keep every hint short (title 26, body 70) and start every title with Tap, Add or Start, or say "Your ..." or "Study or ..." for a thing it lights that is not a button', () => {
    for (const hint of [...allHints, ...Object.values(ENTRY_LINKS)]) {
      expect(hint.title.length).toBeLessThanOrEqual(26);
      expect(hint.body.length).toBeLessThanOrEqual(70);
      expect(hint.title).toMatch(/^(Tap|Add|Start|Your |Study or )/);
    }
  });

  it('never say Open it, mention Earn points, or carry a video', () => {
    const text = JSON.stringify(TOUR_STEPS.map(({ done: _done, ...rest }) => rest));
    expect(text).not.toMatch(/Open it|Earn points/i);
    for (const step of TOUR_STEPS) expect(step).not.toHaveProperty('video');
  });

  it('keep the titles of ticked steps to 14 characters', () => {
    for (const step of TOUR_STEPS.filter((candidate) => candidate.done)) expect(step.title.length).toBeLessThanOrEqual(14);
  });

  it('say that an exam costs 0.25 points per item, and that points are taken when it is made', () => {
    const exam = TOUR_STEPS[4];
    expect(exam.why).toContain('0.25 points');
    expect(exam.todo.join(' ')).toContain('0.25 points');
  });
});

describe('the Done ticks', () => {
  it('tick Home always, and topics, questions, exams and study goals each from one read', () => {
    const [home, topics, questions, importStep, exam, ...rest] = TOUR_STEPS;
    expect(home.done?.(progress())).toBe(true);
    expect(topics.done?.(progress())).toBe(false);
    expect(topics.done?.(progress({ topicCount: 1 }))).toBe(true);
    expect(questions.done?.(progress({ topicCount: 1 }))).toBe(false);
    expect(questions.done?.(progress({ questionCount: 3 }))).toBe(true);
    expect(importStep.done).toBeUndefined();
    expect(exam.done?.(progress())).toBe(false);
    expect(exam.done?.(progress({ examCount: 1 }))).toBe(true);
    const doneTitles = rest.filter((step) => step.done).map((step) => step.title);
    expect(doneTitles).toEqual(['Study goals']);
    expect(rest.find((step) => step.title === 'Study goals')?.done?.(progress({ hasStudyGoal: true }))).toBe(true);
  });
});

describe('where Take the tour starts', () => {
  it('is Home on an empty phone, and when nothing can be read', () => {
    expect(firstStepNotDone(progress())).toBe(0);
    expect(firstStepNotDone(null)).toBe(0);
  });

  it('is Questions (step 3) with topics but no questions', () => {
    expect(firstStepNotDone(progress({ topicCount: 1 }))).toBe(2);
  });

  it('is New exam (step 5) with topics and questions but no exam', () => {
    expect(firstStepNotDone(progress({ topicCount: 2, questionCount: 5 }))).toBe(4);
  });

  it('is Study goals (step 9) with an exam too but no goal', () => {
    expect(firstStepNotDone(progress({ topicCount: 2, questionCount: 5, examCount: 1 }))).toBe(8);
  });

  it('is Home again once every tick is earned', () => {
    expect(firstStepNotDone(progress({ topicCount: 2, questionCount: 5, examCount: 1, hasStudyGoal: true }))).toBe(0);
  });
});

describe('the Phase 2 targets (R-6 to R-8)', () => {
  const links = TOUR_STEPS.flatMap((step) => step.links);
  const allTargets = new Set(links.flatMap((link) => [link.target, link.fallback?.target]));

  it('point at the editor Next question, the Results free row and the empty topic buttons', () => {
    for (const id of ['question.next', 'results.next', 'topic.writeQuestion', 'topic.importExcel']) expect(allTargets.has(id as never), id).toBe(true);
  });

  it('put Next question on the editor and the free row on Results, each the last link of its step', () => {
    expect(links.find((link) => link.target === 'question.next')?.on).toBe('question');
    expect(links.find((link) => link.target === 'results.next')?.on).toBe('results');
  });

  it('use the Phase 2 to-do lines for Questions, Import from Excel and Take and retake', () => {
    const todo = (title: string) => TOUR_STEPS.find((step) => step.title === title)?.todo;
    expect(todo('Questions')).toEqual([
      'Open the Topics tab, open a topic',
      'Tap Write a question, or Import from templates',
      'Type the question, then its answer',
      'Tap Next question to write another of the same type',
    ]);
    expect(todo('Import from Excel')?.[0]).toBe('Open a topic. Tap Import from Excel, or ⋮');
    expect(todo('Take and retake')).toEqual([
      'Open an exam, tap Start, or Continue if you stopped',
      'When you finish, Results shows your score',
      'Tap Flashcards or Progress to look at that topic',
      'Tap Retake. The price shows on the button',
    ]);
  });
});
