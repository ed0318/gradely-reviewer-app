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

const releaseFor = (version: string) => {
  const release = RELEASES.find((candidate) => candidate.version === version);
  if (release === undefined) throw new Error(`No release ${version} in RELEASES`);
  return release;
};

const LAUNCH_NOTES = [
  'Write your own topics and questions: multiple choice, true or false, identification and essay.',
  'Choose your education level when you set up. It decides which templates you can import. You can change it later in Settings for 50 points. Your topics, questions, exams and progress stay.',
  'Import questions from an Excel sheet, or export a topic to one.',
  'Study with flashcards. They work without internet.',
  'Make an exam from a topic. Each item costs 0.25 points. Before points are used to make, schedule or retake an exam, the app asks Yes or No.',
  'Take exams, see your score and retake the items you missed. Results has Flashcards and Progress for the topic you just took.',
  'After you submit, the app shows Checking your answers for 3 seconds. A score of 75% or more passes and shows confetti, unless an essay is still waiting to be marked.',
  "Home shows one next step and a strip with today's items and your last score.",
  'Daily inspiration shows a short motivational quote when you open the app. In Settings, under Notifications, Show it lets you pick Every time or Once a day. The quote changes every 12 hours. See the current quote opens it any time.',
  'Progress shows TODAY and RECENT SCORES, where you can set a daily goal or exam date. Weak spots shows your weakest topic and the type of question you miss most.',
  'Play music while you take an exam: songs from your phone, links to audio files, or four bright built-in piano pieces by Bach. Music starts on with one built-in piece. Change it in Settings, under Music.',
  'Settings has the tour, a step-by-step guide, Data summary, FAQ, Fix a problem and Send feedback.',
  'Buy points in the app. Points are not real money. If you are under 13, ask a parent first. Back up your topics to restore them on a new phone.',
  'Gradely Reviewer is for ages 11 and up. Ages 11 and 12 need a parent or guardian to agree.',
  'Exam questions are easier to read. Each question sits on a white card in lighter, calmer text, and the answer buttons have clearer edges.',
  'Import questions from templates into any topic. Pick a subject for your level, or LET, CSE, Nursing or CPA for board exams, then tick a whole set or only the questions you want. They are practice questions written by Gradely. Check the answers: you can edit or delete any of them.',
  'Look through the templates for your level, with their answers, in Settings, under From Gradely, Question templates.',
];

describe("What's new releases", () => {
  it('starts with the installed version, so a build cannot ship without its note', () => {
    expect(RELEASES[0].version).toBe(appConfig.expo.version);
  });

  it('lists only 1.0, the public launch', () => {
    expect(RELEASES.map((release) => release.version)).toEqual(['1.0']);
    const versions = RELEASES.map((release) => release.version);
    for (let index = 1; index < versions.length; index += 1) expect(compareVersions(versions[index - 1], versions[index])).toBeGreaterThan(0);
  });

  it('gives every release notes and a day that is a real YYYY-MM-DD (or none)', () => {
    for (const release of RELEASES) {
      expect(release.notes.length).toBeGreaterThan(0);
      if (release.date !== null) expect(formatReleaseDate(release.date)).not.toBe(release.date);
    }
  });

  it('holds the 1.0 launch entry with no day until release and its seventeen notes, worded as approved', () => {
    const release = releaseFor('1.0');
    expect(release.date).toBeNull();
    expect(release.notes).toEqual(LAUNCH_NOTES);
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
