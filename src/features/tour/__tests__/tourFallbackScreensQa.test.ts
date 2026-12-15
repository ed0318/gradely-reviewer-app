import { describe, expect, it } from 'vitest';
import { hintFor, resolveLink, wantedTargets } from '../resolveLink';
import { TOUR_STEPS, type LinkScreen, type TargetId } from '../steps';

/**
 * QA, T16 of docs/specs/reviewer-redesign.md (R-10 part 2): "every fallback lights a control that exists".
 * A `TourTarget` is focus-gated: it reports only while its own screen is in front. So a fallback can only be lit
 * when it is drawn on the same screen as the link it belongs to. The map below is where each fallback target is
 * drawn in the app (grep `TourTarget id=` in app/ and src/).
 */
const DRAWN_ON: Partial<Record<TargetId, LinkScreen>> = {
  'home.start': '/', // HomeStartCards
  'topics.emptyNew': '/topics', // TopicsEmpty
  'exams.emptyNew': '/exams', // ExamsEmpty
  'progress.newExam': '/progress', // Progress empty state
  'topic.addQuestion': 'topic', // AddQuestionButton, topic/[id] only
  'topic.writeQuestion': 'topic', // TopicListEmpty
  'topic.importExcel': 'topic', // TopicListEmpty
  'examDetail.primary': 'examDetail', // ExamDetailFooter, exams/[id] only
  'results.retake': 'results', // app/exam/[id]/results.tsx, around the paid Retake footer
};

const linksWithFallback = TOUR_STEPS.flatMap((step) => step.links.filter((link) => link.fallback).map((link) => ({ step: step.title, link })));

describe('tour fallbacks are drawn on the screen of their link (R-10)', () => {
  it('knows where every fallback target is drawn', () => {
    for (const { link } of linksWithFallback) expect(DRAWN_ON[link.fallback!.target], link.fallback!.target).toBeDefined();
  });

  // Guards the earlier gap: `question.next` fell back to `topic.addQuestion` and `results.next` to `examDetail.primary`,
  // both drawn on another screen, so focus gating kept them dark and Show me lit nothing.
  it('every fallback is a control on the same screen as its link', () => {
    const offScreen = linksWithFallback
      .filter(({ link }) => DRAWN_ON[link.fallback!.target] !== link.on)
      .map(({ step, link }) => `${step}: ${link.target} on ${link.on} falls back to ${link.fallback!.target} on ${DRAWN_ON[link.fallback!.target]}`);
    expect(offScreen).toEqual([]);
  });
});

describe('the empty topic lights its own buttons (R-6, R-10)', () => {
  const onTopic = (title: string) => resolveLink(TOUR_STEPS.find((step) => step.title === title)!, '/topic/t1').link;

  it('Questions wants Add question, else Write a question with the copy text', () => {
    const link = onTopic('Questions');
    expect(wantedTargets(link)).toEqual(['topic.addQuestion', 'topic.writeQuestion']);
    expect(hintFor(link, 'topic.writeQuestion')).toEqual({ title: 'Tap Write a question', body: 'Type the question, then its answer.' });
  });

  it('Import from Excel wants the ⋮ menu, else the Import from Excel button with the copy text', () => {
    const link = onTopic('Import from Excel');
    expect(wantedTargets(link)).toEqual(['topic.menu', 'topic.importExcel']);
    expect(hintFor(link, 'topic.importExcel')).toEqual({ title: 'Tap Import from Excel', body: 'Fill the template, then choose your file.' });
  });

  it('Flashcards wants Study with flashcards, else Write a question', () => {
    expect(wantedTargets(onTopic('Flashcards'))).toEqual(['topic.flashcards', 'topic.writeQuestion']);
  });
});

describe('the editor and Results light only their own Phase 2 controls (R-10)', () => {
  it('Next question is lit only for the Questions step; every other step on the editor lights Back', () => {
    for (const step of TOUR_STEPS) {
      const { link } = resolveLink(step, '/question/q1');
      expect(link.target, step.title).toBe(step.title === 'Questions' ? 'question.next' : 'nav.back');
    }
  });

  it('the free row is lit only for Take and retake; every other step on Results lights Back', () => {
    for (const step of TOUR_STEPS) {
      const { link } = resolveLink(step, '/exam/e1/results');
      expect(link.target, step.title).toBe(step.title === 'Take and retake' ? 'results.next' : 'nav.back');
    }
  });

  it('Next question and the free row use the copy text', () => {
    const question = resolveLink(TOUR_STEPS.find((step) => step.title === 'Questions')!, '/question/q1').link;
    expect(question.hint).toEqual({ title: 'Tap Next question', body: 'It saves this one and opens a new one. Done goes back to the topic.' });
    const results = resolveLink(TOUR_STEPS.find((step) => step.title === 'Take and retake')!, '/exam/e1/results').link;
    expect(results.hint).toEqual({ title: 'Study or check progress', body: 'Flashcards and Progress open the topic you just took.' });
  });
});
