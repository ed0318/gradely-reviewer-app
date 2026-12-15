import { describe, expect, it } from 'vitest';
import { hintFor, resolveLink, wantedTargets, type LitLink } from '../resolveLink';
import { ENTRY_LINKS } from '../tourEntryLinks';
import { TOUR_STEPS, type TargetId } from '../steps';
import { isTourHiddenOn } from '../tourScreens';

/**
 * QA, T6 of docs/specs/reviewer-guide-and-tour.md: every one of the 12 chains walked link by link, the way a
 * person taps through it (D16), from every screen Show me can be tapped on. A walk follows what each tap opens:
 * a tab opens its tab, the picture opens Settings, the first row opens its page, Back lands on the screen below.
 */

/** Where Back lands from each pushed screen (the usual way in: Settings from Home, New exam from Exams). */
const BACK_LANDS_ON: Record<string, string> = {
  '/settings': '/',
  '/settings/guide': '/settings',
  '/settings/backup': '/settings',
  '/settings/profile': '/settings',
  '/points/buy': '/points',
  '/points/history': '/points',
  '/exam/new': '/exams',
  '/exams/e1': '/exams',
  '/exam/e1/results': '/exams/e1',
  '/topic/t1': '/topics',
  '/topic/t1/import': '/topic/t1',
  '/topic/t1/flashcards': '/topic/t1',
  '/question/q1': '/topic/t1',
};

const TABS = ['/', '/topics', '/exams', '/progress', '/points'];
const PUSHED = Object.keys(BACK_LANDS_ON);

/** What a tap on a lit link that is not the last opens. */
function screenAfterTap(target: TargetId, pathname: string): string {
  switch (target) {
    case 'tab.home':
      return '/';
    case 'tab.topics':
      return '/topics';
    case 'tab.exams':
      return '/exams';
    case 'tab.progress':
      return '/progress';
    case 'tab.points':
      return '/points';
    case 'header.account':
      return '/settings';
    case 'topics.firstRow':
      return '/topic/t1';
    case 'exams.firstRow':
      return '/exams/e1';
    case 'topic.addQuestion':
      return '/question/q1';
    case 'examDetail.primary':
      return '/exam/e1/results';
    case 'nav.back':
      return BACK_LANDS_ON[pathname];
    default:
      throw new Error(`${target} is not a link that leads on, yet it was not final (on ${pathname})`);
  }
}

type Walk = { targets: TargetId[]; titles: string[] };

/** Taps every lit link in turn until the step's final link is lit. Fails on a loop or a dead end. */
function walk(stepIndex: number, start: string): Walk {
  const step = TOUR_STEPS[stepIndex];
  const targets: TargetId[] = [];
  const titles: string[] = [];
  let pathname = start;
  for (let tap = 0; tap < 7; tap += 1) {
    const { link, isFinal } = resolveLink(step, pathname);
    targets.push(link.target);
    titles.push(link.hint.title);
    if (isFinal) return { targets, titles };
    pathname = screenAfterTap(link.target, pathname);
    expect(pathname, `step ${stepIndex + 1} from ${start}: Back from ${targets.join(' → ')} leads nowhere`).toBeDefined();
  }
  throw new Error(`step ${stepIndex + 1} from ${start} never reached its final link: ${targets.join(' → ')}`);
}

const finalTarget = (stepIndex: number) => TOUR_STEPS[stepIndex].links[TOUR_STEPS[stepIndex].links.length - 1].target;

describe('all 12 chains reach their final control from every screen', () => {
  for (const [index, step] of TOUR_STEPS.entries()) {
    it(`step ${index + 1} (${step.title}) ends at ${finalTarget(index)} from every tab, Settings and every pushed screen, in 6 taps or fewer (at most two of them Back)`, () => {
      for (const start of [...TABS, ...PUSHED]) {
        const { targets } = walk(index, start);
        expect(targets[targets.length - 1], `from ${start}`).toBe(finalTarget(index));
        expect(targets.length, `from ${start}: ${targets.join(' → ')}`).toBeLessThanOrEqual(6);
        const forward = targets.filter((target) => target !== 'nav.back');
        expect(targets.length - forward.length, `from ${start}: ${targets.join(' → ')}`).toBeLessThanOrEqual(2);
        expect(new Set(forward).size, `from ${start} a link repeats: ${targets.join(' → ')}`).toBe(forward.length);
      }
    });
  }
});

describe('the chains in the Tour steps table, from Home', () => {
  it('match the table link by link', () => {
    const fromHome = TOUR_STEPS.map((_, index) => walk(index, '/').targets);
    expect(fromHome).toEqual([
      ['home.nextStep'],
      ['tab.topics', 'topics.new'],
      ['tab.topics', 'topics.firstRow', 'topic.addQuestion', 'question.next'],
      ['tab.topics', 'topics.firstRow', 'topic.menu'],
      ['tab.exams', 'exams.new'],
      ['tab.exams', 'exams.firstRow', 'examDetail.primary', 'results.next'],
      ['tab.topics', 'topics.firstRow', 'topic.flashcards'],
      ['tab.progress', 'progress.scores'],
      ['header.account', 'settings.studyGoals'],
      ['header.account', 'settings.backup'],
      ['tab.points', 'points.buy'],
      ['tab.points', 'points.send'],
    ]);
  });

  it('give each link its own hint, as in the Show me hints table', () => {
    expect(walk(1, '/').titles).toEqual(['Tap Topics', 'Tap New topic']);
    expect(walk(2, '/').titles).toEqual(['Tap Topics', 'Tap a topic', 'Tap Add question', 'Tap Next question']);
    expect(walk(5, '/').titles).toEqual(['Tap Exams', 'Tap an exam', 'Tap Start or Continue', 'Study or check progress']);
    expect(walk(8, '/').titles).toEqual(['Tap your photo', 'Tap Study goals']);
    expect(walk(9, '/').titles).toEqual(['Tap your photo', 'Tap Your data']);
    expect(walk(11, '/').titles).toEqual(['Tap Points', 'Tap Send points']);
  });
});

describe('a pushed screen that is not in the chain lights Back first (D16)', () => {
  it('lights Back on every pushed screen for every step that has no link there', () => {
    for (const [index, step] of TOUR_STEPS.entries()) {
      for (const pathname of PUSHED) {
        const isOwnScreen = (pathname === '/topic/t1' && step.links.some((link) => link.on === 'topic'))
          || (pathname === '/exams/e1' && step.links.some((link) => link.on === 'examDetail'))
          || (pathname === '/question/q1' && step.links.some((link) => link.on === 'question'))
          || (pathname === '/exam/e1/results' && step.links.some((link) => link.on === 'results'))
          || (pathname === '/settings' && step.place === '/settings');
        if (isOwnScreen) continue;
        const { link, isFinal } = resolveLink(step, pathname);
        expect({ step: index + 1, pathname, target: link.target, isFinal }).toEqual({ step: index + 1, pathname, target: 'nav.back', isFinal: false });
        expect(link.hint).toEqual(ENTRY_LINKS['nav.back']);
      }
    }
  });

  it('runs Back, then the picture, then Study goals for step 9 tapped on Buy points (the AC example)', () => {
    expect(walk(8, '/points/buy')).toEqual({
      targets: ['nav.back', 'header.account', 'settings.studyGoals'],
      titles: ['Tap Back', 'Tap your photo', 'Tap Study goals'],
    });
  });

  it('runs Back, then New topic for step 2 tapped on a topic page (the spec example)', () => {
    expect(walk(1, '/topic/t1').targets).toEqual(['nav.back', 'topics.new']);
  });

  it('walks back two screens from deep inside a topic before the way there', () => {
    expect(walk(4, '/topic/t1/import').targets).toEqual(['nav.back', 'nav.back', 'tab.exams', 'exams.new']);
  });

  it('lights Back from the guide for the Settings steps, and Back lands on the final control', () => {
    expect(walk(9, '/settings/guide').targets).toEqual(['nav.back', 'settings.backup']);
    expect(walk(9, '/settings/backup').targets).toEqual(['nav.back', 'settings.backup']);
  });

  it('stays on its own pushed screen when that screen is in the chain, wherever it was opened from', () => {
    expect(resolveLink(TOUR_STEPS[2], '/topic/another-topic')).toMatchObject({ link: { target: 'topic.addQuestion' }, isFinal: false });
    expect(resolveLink(TOUR_STEPS[2], '/question/another-question')).toMatchObject({ link: { target: 'question.next' }, isFinal: true });
    expect(resolveLink(TOUR_STEPS[5], '/exams/another-exam')).toMatchObject({ link: { target: 'examDetail.primary' }, isFinal: false });
    expect(resolveLink(TOUR_STEPS[5], '/exam/another-exam/results')).toMatchObject({ link: { target: 'results.next' }, isFinal: true });
  });

  it('never treats a screen the tour hides on as part of a chain', () => {
    for (const pathname of ['/points/send', '/exam/e1/take']) {
      expect(isTourHiddenOn(pathname)).toBe(true);
      for (const step of TOUR_STEPS) expect(resolveLink(step, pathname).link.target).toBe('nav.back');
    }
  });
});

describe('fallbacks on an empty phone (D15)', () => {
  const linkOn = (stepIndex: number, pathname: string): LitLink => resolveLink(TOUR_STEPS[stepIndex], pathname).link;

  it('wants the empty state New topic beside the first row on empty Topics, for steps 3, 4 and 7', () => {
    for (const index of [2, 3, 6]) {
      const link = linkOn(index, '/topics');
      expect(wantedTargets(link)).toEqual(['topics.firstRow', 'topics.emptyNew']);
      expect(hintFor(link, 'topics.emptyNew').title).toBe('Tap New topic');
    }
    expect(hintFor(linkOn(2, '/topics'), 'topics.emptyNew').body).toBe('Make a topic first. Questions go inside it.');
    expect(hintFor(linkOn(3, '/topics'), 'topics.emptyNew').body).toBe('Make a topic, then import into it from its ⋮.');
    expect(hintFor(linkOn(6, '/topics'), 'topics.emptyNew').body).toBe('Flashcards need a topic with 1 question or more.');
  });

  it("wants No exams yet's New exam on empty Exams for step 6", () => {
    const link = linkOn(5, '/exams');
    expect(wantedTargets(link)).toEqual(['exams.firstRow', 'exams.emptyNew']);
    expect(hintFor(link, 'exams.emptyNew')).toEqual({ title: 'Tap New exam', body: 'Make an exam first. Then you can take it.' });
  });

  it('wants the No scores yet New exam on empty Weak spots for step 8', () => {
    const link = linkOn(7, '/progress');
    expect(wantedTargets(link)).toEqual(['progress.scores', 'progress.newExam']);
    expect(hintFor(link, 'progress.newExam')).toEqual({ title: 'Tap New exam', body: 'Finish an exam first. Your scores show up here.' });
  });

  it('wants Write a question on a topic with no questions for step 7', () => {
    const link = linkOn(6, '/topic/t1');
    expect(wantedTargets(link)).toEqual(['topic.flashcards', 'topic.writeQuestion']);
    expect(hintFor(link, 'topic.writeQuestion')).toEqual({ title: 'Add a question first', body: 'Flashcards need 1 question or more.' });
  });

  it('wants Write a question on an empty topic for step 3, and Import from Excel for step 4', () => {
    const questions = linkOn(2, '/topic/t1');
    expect(wantedTargets(questions)).toEqual(['topic.addQuestion', 'topic.writeQuestion']);
    expect(hintFor(questions, 'topic.writeQuestion')).toEqual({ title: 'Tap Write a question', body: 'Type the question, then its answer.' });
    const excel = linkOn(3, '/topic/t1');
    expect(wantedTargets(excel)).toEqual(['topic.menu', 'topic.importExcel']);
    expect(hintFor(excel, 'topic.importExcel')).toEqual({ title: 'Tap Import from Excel', body: 'Fill the template, then choose your file.' });
  });

  it('wants Next question alone in the editor for step 3, and the Retake footer beside the free row on Results for step 6', () => {
    expect(wantedTargets(linkOn(2, '/question/q1'))).toEqual(['question.next']);
    const results = linkOn(5, '/exam/e1/results');
    expect(wantedTargets(results)).toEqual(['results.next', 'results.retake']);
    expect(hintFor(results, 'results.retake')).toEqual({ title: 'Tap Retake', body: 'The price shows on the button.' });
  });

  it('keeps the own hint for the own target, never the fallback one', () => {
    const link = linkOn(6, '/topic/t1');
    expect(hintFor(link, 'topic.flashcards').title).toBe('Tap Study with flashcards');
  });
});
