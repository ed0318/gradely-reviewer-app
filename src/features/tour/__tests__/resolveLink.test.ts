import { describe, expect, it } from 'vitest';
import { linkScreenOf, resolveLink, wantedTargets } from '../resolveLink';
import { TOUR_STEPS } from '../steps';

const lit = (stepNumber: number, pathname: string) => {
  const { link, isFinal } = resolveLink(TOUR_STEPS[stepNumber - 1], pathname);
  return { target: link.target, isFinal };
};

describe('which screen a pathname is', () => {
  it('knows the tabs, Settings, a topic page and an exam page, and nothing else', () => {
    expect(linkScreenOf('/')).toBe('/');
    expect(linkScreenOf('/topics')).toBe('/topics');
    expect(linkScreenOf('/settings')).toBe('/settings');
    expect(linkScreenOf('/topic/abc')).toBe('topic');
    expect(linkScreenOf('/exams/abc')).toBe('examDetail');
    expect(linkScreenOf('/question/abc')).toBe('question');
    expect(linkScreenOf('/exam/abc/results')).toBe('results');
    expect(linkScreenOf('/exam/abc/take')).toBeNull();
    expect(linkScreenOf('/topic/abc/flashcards')).toBeNull();
    expect(linkScreenOf('/points/buy')).toBeNull();
    expect(linkScreenOf('/exam/new')).toBeNull();
  });
});

describe('the chain, from the screen in front (D16)', () => {
  it('lights the way there from a tab that is not the step\'s own, then the step\'s link on its own tab', () => {
    expect(lit(2, '/')).toEqual({ target: 'tab.topics', isFinal: false });
    expect(lit(2, '/topics')).toEqual({ target: 'topics.new', isFinal: true });
    expect(lit(1, '/exams')).toEqual({ target: 'tab.home', isFinal: false });
    expect(lit(1, '/')).toEqual({ target: 'home.nextStep', isFinal: true });
    expect(lit(5, '/points')).toEqual({ target: 'tab.exams', isFinal: false });
    expect(lit(8, '/topics')).toEqual({ target: 'tab.progress', isFinal: false });
    expect(lit(11, '/')).toEqual({ target: 'tab.points', isFinal: false });
    expect(lit(12, '/points')).toEqual({ target: 'points.send', isFinal: true });
  });

  it('runs the three-link steps link by link', () => {
    expect(lit(3, '/')).toEqual({ target: 'tab.topics', isFinal: false });
    expect(lit(3, '/topics')).toEqual({ target: 'topics.firstRow', isFinal: false });
    expect(lit(3, '/topic/t1')).toEqual({ target: 'topic.addQuestion', isFinal: false });
    expect(lit(3, '/question/q1')).toEqual({ target: 'question.next', isFinal: true });
    expect(lit(4, '/topic/t1')).toEqual({ target: 'topic.menu', isFinal: true });
    expect(lit(6, '/exams')).toEqual({ target: 'exams.firstRow', isFinal: false });
    expect(lit(6, '/exams/e1')).toEqual({ target: 'examDetail.primary', isFinal: false });
    expect(lit(6, '/exam/e1/results')).toEqual({ target: 'results.next', isFinal: true });
    expect(lit(7, '/topic/t1')).toEqual({ target: 'topic.flashcards', isFinal: true });
  });

  it('lights the account button from a tab for the Settings steps, then the group on Settings', () => {
    expect(lit(9, '/')).toEqual({ target: 'header.account', isFinal: false });
    expect(lit(9, '/points')).toEqual({ target: 'header.account', isFinal: false });
    expect(lit(9, '/settings')).toEqual({ target: 'settings.studyGoals', isFinal: true });
    expect(lit(10, '/settings')).toEqual({ target: 'settings.backup', isFinal: true });
  });

  it('lights Back on any other screen, and the chain goes on from where Back lands', () => {
    expect(lit(2, '/topic/t1')).toEqual({ target: 'nav.back', isFinal: false });
    expect(lit(9, '/points/buy')).toEqual({ target: 'nav.back', isFinal: false });
    expect(lit(5, '/exam/new')).toEqual({ target: 'nav.back', isFinal: false });
    expect(lit(2, '/settings')).toEqual({ target: 'nav.back', isFinal: false });
    expect(lit(3, '/exams/e1')).toEqual({ target: 'nav.back', isFinal: false });
    expect(lit(2, '/topic/t1/flashcards')).toEqual({ target: 'nav.back', isFinal: false });
  });

  it('answers every step from every screen with a hint', () => {
    for (const step of TOUR_STEPS) {
      for (const pathname of ['/', '/topics', '/exams', '/progress', '/points', '/settings', '/topic/t1', '/exams/e1', '/points/buy']) {
        const { link } = resolveLink(step, pathname);
        expect(link.hint.title.length).toBeGreaterThan(0);
      }
    }
  });
});

describe('the fallback', () => {
  it('is wanted beside its target, so the spotlight lights whichever is on screen', () => {
    const { link } = resolveLink(TOUR_STEPS[2], '/topics');
    expect(wantedTargets(link)).toEqual(['topics.firstRow', 'topics.emptyNew']);
    expect(wantedTargets(resolveLink(TOUR_STEPS[1], '/topics').link)).toEqual(['topics.new', 'topics.emptyNew']);
  });
});
