import { describe, expect, it } from 'vitest';
import type { TopicListItem } from '@/db/records';
import type { UpNextAttempt } from '@/db/repositories/attempts';
import { pickHomeNextStep } from '../pickHomeNextStep';

const upNext = (status: UpNextAttempt['status']): UpNextAttempt => ({ attemptId: 'a1', examId: 'e1', examName: 'Drill', itemCount: 30, status, scheduledAt: status === 'scheduled' ? 1_000 : null });
const topic = (id: string, questionCount: number): TopicListItem => ({ id, title: `Topic ${id}`, subjectLabel: null, updatedAt: 1, questionCount });

describe('pickHomeNextStep: first match wins', () => {
  it('row 1: an exam in progress is Continue', () => {
    const step = pickHomeNextStep({ upNext: upNext('in_progress'), recentTopics: [topic('t1', 5)], topicsStatus: 'ready' });
    expect(step).toEqual({ kind: 'exam', upNext: upNext('in_progress') });
  });

  it('row 2: an exam that is ready is Start', () => {
    expect(pickHomeNextStep({ upNext: upNext('ready'), recentTopics: [], topicsStatus: 'ready' })).toEqual({ kind: 'exam', upNext: upNext('ready') });
  });

  it('row 3: a scheduled exam is offered too, ahead of any topic step', () => {
    expect(pickHomeNextStep({ upNext: upNext('scheduled'), recentTopics: [topic('t1', 0)], topicsStatus: 'ready' })).toEqual({ kind: 'exam', upNext: upNext('scheduled') });
  });

  it('row 4: no topics is the first step, a new topic', () => {
    expect(pickHomeNextStep({ upNext: null, recentTopics: [], topicsStatus: 'ready' })).toEqual({ kind: 'firstTopic' });
  });

  it('row 5: none of the recent topics has questions, so the newest one is opened to add them', () => {
    expect(pickHomeNextStep({ upNext: null, recentTopics: [topic('new', 0), topic('old', 0)], topicsStatus: 'ready' })).toEqual({ kind: 'addQuestions', topicId: 'new', topicTitle: 'Topic new' });
  });

  it('row 6: otherwise a new exam from the newest topic that has questions, skipping an empty newer one', () => {
    expect(pickHomeNextStep({ upNext: null, recentTopics: [topic('empty', 0), topic('mid', 12), topic('old', 40)], topicsStatus: 'ready' })).toEqual({
      kind: 'newExam',
      topicId: 'mid',
      topicTitle: 'Topic mid',
      itemCount: 12,
    });
  });
});

describe('pickHomeNextStep while the topics are not read', () => {
  it.each(['loading', 'error', 'retrying'] as const)('never says "make a topic" or "add questions" while the read is %s', (topicsStatus) => {
    expect(pickHomeNextStep({ upNext: null, recentTopics: [], topicsStatus })).toBeNull();
    expect(pickHomeNextStep({ upNext: null, recentTopics: [topic('t1', 0)], topicsStatus })).toBeNull();
  });

  it.each(['loading', 'error', 'retrying'] as const)('still offers an exam when the topics read is %s', (topicsStatus) => {
    expect(pickHomeNextStep({ upNext: upNext('ready'), recentTopics: [], topicsStatus })).toEqual({ kind: 'exam', upNext: upNext('ready') });
  });
});
