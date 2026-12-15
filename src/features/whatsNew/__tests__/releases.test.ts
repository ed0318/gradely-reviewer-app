import { describe, expect, it } from 'vitest';
import appConfig from '../../../../app.json';
import { formatReleaseDate } from '../formatReleaseDate';
import { RELEASES } from '../releases';

const compareVersions = (a: string, b: string) => {
  const [left, right] = [a, b].map((version) => version.split('.').map(Number));
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    const difference = (left[index] ?? 0) - (right[index] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
};

describe("What's new releases", () => {
  it('starts with the installed version, so a build cannot ship without its note', () => {
    expect(RELEASES[0].version).toBe(appConfig.expo.version);
  });

  it('lists 1.1 then 1.0, newest first, each version once', () => {
    expect(RELEASES.map((release) => release.version)).toEqual(['1.1', '1.0']);
    const versions = RELEASES.map((release) => release.version);
    for (let index = 1; index < versions.length; index += 1) expect(compareVersions(versions[index - 1], versions[index])).toBeGreaterThan(0);
  });

  it('gives every release notes and a day that is a real YYYY-MM-DD (or none)', () => {
    for (const release of RELEASES) {
      expect(release.notes.length).toBeGreaterThan(0);
      if (release.date !== null) expect(formatReleaseDate(release.date)).not.toBe(release.date);
    }
  });

  it('holds both phases of the redesign in the one 1.1 entry, worded as in the spec', () => {
    const notes = RELEASES[0].notes;
    expect(notes.slice(0, 7)).toEqual([
      'Home shows one next step: continue an exam, add questions or make a new exam.',
      "A strip on Home shows today's items and your last score.",
      'Progress now starts with TODAY and RECENT SCORES. Set a daily goal or exam date right there.',
      'A new topic starts with Write a question and Import from Excel.',
      'Next question saves your question and opens a new one of the same type.',
      'Results has Flashcards and Progress for the topic you just took.',
      'New exam on a topic with no questions now takes you to add them.',
    ]);
    expect(RELEASES.filter((release) => release.notes.some((note) => note.startsWith('Next question')))).toHaveLength(1);
  });

  it('says nothing about ads, Earn or sending points, which are off in production', () => {
    expect(RELEASES.flatMap((release) => release.notes).join(' ')).not.toMatch(/\bads?\b|\bearn|send(ing)? points/i);
  });
});

describe('formatReleaseDate', () => {
  it('writes a day as "13 Dec 2026", whatever the phone\'s zone', () => {
    expect(formatReleaseDate('2026-12-13')).toBe('13 Dec 2026');
    expect(formatReleaseDate('2026-01-01')).toBe('1 Jan 2026');
    expect(formatReleaseDate('2028-02-29')).toBe('29 Feb 2028');
  });

  it('returns anything that is not a real day unchanged', () => {
    for (const text of ['TBD', '2026-13-01', '2026-02-30', '2026-00-10', '13 Dec 2026', '']) expect(formatReleaseDate(text)).toBe(text);
  });
});
