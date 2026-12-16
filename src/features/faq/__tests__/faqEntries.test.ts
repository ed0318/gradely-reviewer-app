import { describe, expect, it } from 'vitest';
import { buildFaqSections } from '../faqEntries';

const allText = (isEarnOn: boolean) => buildFaqSections(isEarnOn).flatMap((section) => section.entries.flatMap((entry) => [entry.q, entry.a])).join(' ');
const questions = (isEarnOn: boolean) => buildFaqSections(isEarnOn).flatMap((section) => section.entries.map((entry) => entry.q));

describe('the FAQ', () => {
  it('has the four sections in order', () => {
    expect(buildFaqSections(false).map((section) => section.label)).toEqual(['HOW IT WORKS', 'POINTS', 'PRIVACY', 'TERMS IN SHORT']);
  });

  it('has each question once, with an answer', () => {
    for (const isEarnOn of [false, true]) {
      expect(new Set(questions(isEarnOn)).size).toBe(questions(isEarnOn).length);
      for (const entry of buildFaqSections(isEarnOn).flatMap((section) => section.entries)) expect(entry.a.length).toBeGreaterThan(20);
    }
  });

  it('says nothing about ads or earning while Earn is off', () => {
    expect(allText(false)).not.toMatch(/\bads?\b|earned|Google receives|Watch an ad/i);
    expect(questions(false)).not.toContain("Why can't I send points I earned?");
  });

  it('adds the ad answers, and the earned-points question, when Earn is on', () => {
    expect(allText(true)).toMatch(/Watching an ad for points needs internet too/);
    expect(allText(true)).toMatch(/Points from ads do not expire either/);
    expect(allText(true)).toMatch(/When you tap Watch an ad, Google receives/);
    expect(questions(true)).toContain("Why can't I send points I earned?");
    expect(questions(true).length).toBe(questions(false).length + 1);
  });

  it('states the 11-and-up rule, the birth month and year, the under-13 answer and the 0.25 point price the terms state', () => {
    expect(allText(false)).toMatch(/aged 11 and up/);
    expect(allText(false)).not.toMatch(/\b16\b/);
    expect(questions(false)).toEqual(expect.arrayContaining(['Why does the app ask for my birth month and year?', 'What is different if I am under 13?']));
    expect(allText(false)).not.toMatch(/marked as made for children/);
    expect(allText(true)).toContain("If you watch ads, they are marked as made for children, and we ask Google for ads that are fine for children and families or, on iPhone, for most ages with a parent's guidance.");
    expect(allText(true)).toContain('If you are under 13, the ad is marked as made for children.');
    expect(allText(false)).toMatch(/Each item costs 0\.25 points, so a 20-item exam costs 5 points/);
  });

  it('uses "log in", as the buttons do, and never "sign in" (the Connected sign-ins section keeps its name)', () => {
    expect(allText(true)).toMatch(/log in/i);
    expect(allText(true).replaceAll('Connected sign-ins', '')).not.toMatch(/sign[ -]in/i);
  });

  it('answers whether Google and Apple can share an account, after the question about moving topics', () => {
    const asked = questions(false);
    expect(asked.indexOf('Can I use Google and Apple on the same account?')).toBe(asked.indexOf('How do I move my topics to a new phone?') + 1);
    expect(allText(false)).toMatch(/Settings → Profile → Delete my account/);
  });
});
