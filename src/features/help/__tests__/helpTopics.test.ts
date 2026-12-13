import { describe, expect, it } from 'vitest';
import { HELP_TOPICS, type HelpBlock } from '../helpTopics';

const textOf = (block: HelpBlock) => (typeof block === 'string' ? block : block.steps.join(' '));
const allText = HELP_TOPICS.flatMap((topic) => [topic.title, ...topic.body.map(textOf)]).join(' ');

describe('Fix a problem topics', () => {
  it('has the seven topics, in order, each with an id once and some words', () => {
    expect(HELP_TOPICS.map((topic) => topic.title)).toEqual([
      "I can't log in",
      'My points did not show up',
      'I was charged but the exam did not start',
      'Restore my topics on a new phone',
      'The app is slow or my phone is full',
      'The app asks me to update',
      "Another person's topics are on this phone",
    ]);
    expect(new Set(HELP_TOPICS.map((topic) => topic.id)).size).toBe(HELP_TOPICS.length);
    for (const topic of HELP_TOPICS) expect(topic.body.length).toBeGreaterThan(0);
  });

  it('numbers steps from the blocks that hold them, never as part of the text', () => {
    const steps = HELP_TOPICS.flatMap((topic) => topic.body).flatMap((block) => (typeof block === 'string' ? [] : block.steps));
    expect(steps.length).toBeGreaterThan(10);
    for (const step of steps) expect(step).not.toMatch(/^\d+\./);
  });

  it('says "log in" for the action and keeps "Sign out" only as the hand-over button\'s name', () => {
    expect(allText).not.toMatch(/sign[ -]in/i);
    expect(allText.match(/sign out/gi)).toEqual(['Sign out']);
  });

  it('names the support address nowhere in the topics: the contact card holds it', () => {
    expect(allText).not.toMatch(/@gradely\.ph/);
  });
});
