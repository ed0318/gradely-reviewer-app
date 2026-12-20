import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => import('@/testing/reactNativeStub'));

const { GUIDE_FIRST_STEP_NUMBERS, GUIDE_PARTS, GUIDE_STEP_COUNT, buildGuideParts } = await import('../guideParts');

/** The routes the spec allows a go link to open. */
const ALLOWED_ROUTES = [
  '/(tabs)',
  '/(tabs)/topics',
  '/(tabs)/exams',
  '/(tabs)/progress',
  '/(tabs)/points',
  '/points/buy',
  '/points/send',
  '/points/history',
  '/settings',
  '/settings/backup',
  '/settings/profile',
];

const everyLine = (isIphone: boolean) =>
  buildGuideParts(isIphone).flatMap((part) => part.steps.flatMap((step) => [step.title, step.summary, ...step.todo, step.tip ?? '', step.go?.label ?? '']));

describe('the guide data', () => {
  it('has 18 steps in the 6 parts, in order', () => {
    expect(GUIDE_STEP_COUNT).toBe(18);
    expect(GUIDE_PARTS.map((part) => part.label)).toEqual(['GET STARTED', 'PRACTISE', 'TAKE EXAMS', 'STAY ON TRACK', 'POINTS', 'KEEP IT SAFE']);
    expect(GUIDE_PARTS.map((part) => part.steps.length)).toEqual([5, 2, 3, 2, 4, 2]);
  });

  it('numbers the steps on across parts', () => {
    expect(GUIDE_FIRST_STEP_NUMBERS).toEqual([0, 5, 7, 10, 12, 16]);
  });

  it('links only to routes on the allow-list, and the last step has no link', () => {
    const links = GUIDE_PARTS.flatMap((part) => part.steps.map((step) => step.go?.href).filter((href) => href !== undefined));
    expect(links.length).toBe(17);
    for (const href of links) expect(ALLOWED_ROUTES).toContain(href);
    expect(GUIDE_PARTS[5].steps[1].go).toBeUndefined();
  });

  it('gives every step a title, a summary and at least one to-do, with a full stop at the end of each line', () => {
    for (const step of GUIDE_PARTS.flatMap((part) => part.steps)) {
      expect(step.title.length).toBeGreaterThan(0);
      expect(step.summary.length).toBeGreaterThan(0);
      expect(step.todo.length).toBeGreaterThan(0);
      for (const line of step.todo) expect(line.endsWith('.')).toBe(true);
    }
  });

  it('has no plan wording, no Earn points and no dash that reads as an em dash', () => {
    for (const isIphone of [false, true]) {
      for (const line of everyLine(isIphone)) {
        expect(line).not.toMatch(/earn points/i);
        expect(line).not.toContain('—');
        expect(line).not.toMatch(/paid plan/i);
      }
    }
    expect(JSON.stringify(GUIDE_PARTS)).not.toContain('paidOnly');
  });
});

describe('the backup step on each phone', () => {
  const backupStep = (isIphone: boolean) => buildGuideParts(isIphone)[5].steps[0];

  it('names Google Drive and Restore from Drive on Android', () => {
    const lines = [...backupStep(false).todo, backupStep(false).tip].join(' ');
    expect(lines).toContain('Connect Google Drive');
    expect(lines).toContain('Restore from Drive');
    expect(lines).toContain('Google Drive');
    expect(lines).not.toMatch(/iCloud/);
  });

  it('names iCloud Drive and Restore from iCloud on iPhone', () => {
    const lines = [...backupStep(true).todo, backupStep(true).tip].join(' ');
    expect(lines).toContain('Save backups to iCloud Drive');
    expect(lines).toContain('Restore from iCloud');
    expect(lines).not.toMatch(/Google|Drive\b(?<!iCloud Drive)/);
  });

  it('keeps every other step the same on both phones', () => {
    expect(buildGuideParts(true).slice(0, 5)).toEqual(buildGuideParts(false).slice(0, 5));
  });

  it('picks the phone it runs on for the exported parts (the stub is Android)', () => {
    expect(GUIDE_PARTS[5].steps[0].todo.join(' ')).toContain('Google Drive');
  });
});

describe('the Phase 2 guide lines (R-6 to R-9)', () => {
  const step = (title: string) => GUIDE_PARTS.flatMap((part) => part.steps).find((candidate) => candidate.title === title);

  it('Add questions starts with Write a question and teaches Next question and Done', () => {
    const todo = step('Add questions')?.todo ?? [];
    expect(todo[0]).toBe('Open a topic and tap Write a question. Once it has questions, tap Add question.');
    expect(todo[3]).toBe('Tap Next question to save it and write another of the same type. Tap Done when you finish.');
    expect(todo).toHaveLength(5);
  });

  it('Import questions from Excel names the button on a new topic and the menu on the others', () => {
    expect(step('Import questions from Excel')?.todo[0]).toBe('Open a topic. On a new topic, tap Import from Excel. Otherwise tap ⋮, then Import questions from Excel.');
  });

  it('Make an exam says what to do with a topic that has no questions, right after the topic line', () => {
    const todo = step('Make an exam')?.todo ?? [];
    expect(todo[2]).toBe('If the topic has no questions yet, tap Add questions to it.');
  });

  it('Take it, read your results points to Flashcards and Progress under the score', () => {
    const todo = step('Take it, read your results')?.todo ?? [];
    expect(todo[todo.indexOf('When you finish, Results shows your score and each answer.') + 1]).toBe(
      'Under your score, tap Flashcards to study that topic, or Progress to see how you are doing in it.',
    );
  });

  it('Track your progress keeps the Progress tab and adds the Results tip', () => {
    expect(step('Track your progress')?.tip).toContain('On Results, tap Progress to see this topic.');
    expect(step('Find your way around Home')?.todo[0]).toContain('Progress and Points');
  });
});
