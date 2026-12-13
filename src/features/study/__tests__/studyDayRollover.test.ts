import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetFakeFileSystem } from '../../backup/__tests__/fakeFileSystem';
import { DEFAULT_STUDY_SETTINGS } from '../studyFileParsing';
import type { StudySettings } from '../studyTypes';

/**
 * The day boundaries end to end on the real study files: what the exam finish and a
 * flashcard mark record (the phone's day at that moment), and what Home then shows
 * (the same reads `useStudyToday` makes, fed to the card view). The phone is in
 * Manila and its clock is frozen, so every midnight here is a Manila midnight.
 */

vi.mock('expo-file-system', () => import('../../backup/__tests__/fakeFileSystem'));
vi.mock('../studyChangeSignal', () => ({ announceStudyChanged: vi.fn() }));

const files = await import('../studyFiles');
const { computeStreak, countQuestionsOn, toManilaDay } = await import('../studyCalendar');
const { buildStudyCardView } = await import('../studyCardView');

const FORMATS = { short: (day: string) => day, long: (day: string) => day };
const originalZone = process.env.TZ;

const at = (isoWithOffset: string) => vi.setSystemTime(new Date(isoWithOffset));
/** What `useTakeSession.finish` records once the attempt is submitted. */
const finishExam = (items: number) => files.recordStudyActivity({ day: toManilaDay(Date.now()), examItems: items });
/** What `useFlashcardRun.mark` records for one card. */
const markCard = () => files.recordStudyActivity({ day: toManilaDay(Date.now()), cards: 1 });
const saveSettings = (settings: Partial<StudySettings>) => files.saveStudySettings({ ...DEFAULT_STUDY_SETTINGS, ...settings });

/** Home's numbers at the phone's clock right now, as `useStudyToday` reads them. */
async function readHome() {
  const [settings, days] = await Promise.all([files.readStudySettings(), files.readStudyLog()]);
  const today = toManilaDay(Date.now());
  const count = countQuestionsOn(days, today);
  const streak = computeStreak(days, today);
  return { today, count, streak, view: buildStudyCardView({ settings, today, count, streak }, FORMATS) };
}

/** One study session per local day, at noon Manila time. */
async function studyOn(days: string[], items = 1): Promise<void> {
  for (const day of days) {
    at(`${day}T12:00:00+08:00`);
    await finishExam(items);
  }
}

beforeEach(() => {
  process.env.TZ = 'Asia/Manila';
  vi.useFakeTimers({ toFake: ['Date'] });
  resetFakeFileSystem();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  if (originalZone === undefined) delete process.env.TZ;
  else process.env.TZ = originalZone;
});

describe('which day a study session counts for', () => {
  it('counts an exam finished at 11:59:59 PM for that day and a card marked at midnight for the next', async () => {
    at('2026-12-09T23:59:59+08:00');
    await finishExam(10);
    at('2026-12-10T00:00:00+08:00');
    await markCard();
    expect(await files.readStudyLog()).toEqual({
      '2026-12-10': { examItems: 0, cards: 1 },
      '2026-12-09': { examItems: 10, cards: 0 },
    });
  });

  it('turns the day at Manila midnight (16:00 UTC), not at UTC midnight', async () => {
    at('2026-12-09T15:59:59Z');
    await markCard();
    at('2026-12-09T16:00:00Z');
    await markCard();
    at('2026-12-10T00:30:00Z');
    await markCard();
    expect(await files.readStudyLog()).toEqual({
      '2026-12-10': { examItems: 0, cards: 2 },
      '2026-12-09': { examItems: 0, cards: 1 },
    });
  });
});

describe('Home across midnight (AC4.5 to AC4.7)', () => {
  it("resets today's count at midnight and keeps yesterday's streak with the carry-over line", async () => {
    await saveSettings({ dailyGoal: 20 });
    await studyOn(['2026-12-08'], 5);
    at('2026-12-09T23:59:00+08:00');
    await finishExam(25);

    const beforeMidnight = await readHome();
    expect(beforeMidnight).toMatchObject({ today: '2026-12-09', count: 25, streak: 2 });
    expect(beforeMidnight.view?.goal).toMatchObject({ count: 25, goal: 20, isMet: true, streak: 2, carryOverText: null });

    at('2026-12-10T00:00:00+08:00');
    const afterMidnight = await readHome();
    expect(afterMidnight).toMatchObject({ today: '2026-12-10', count: 0, streak: 2 });
    expect(afterMidnight.view?.goal).toMatchObject({ count: 0, isMet: false, progress: 0, streak: 2, carryOverText: 'Study today to keep it going' });

    await markCard();
    const afterOneCard = await readHome();
    expect(afterOneCard.view?.goal).toMatchObject({ count: 1, streak: 3, carryOverText: null });
  });

  it('drops the streak after a whole day with no study, and Home shows none', async () => {
    await saveSettings({ dailyGoal: 20 });
    await studyOn(['2026-12-07', '2026-12-08']);
    at('2026-12-10T08:00:00+08:00');
    const home = await readHome();
    expect(home.streak).toBe(0);
    expect(home.view?.goal).toMatchObject({ count: 0, streak: null, carryOverText: null });
    expect(home.view?.accessibilityLabel).not.toContain('streak');
  });

  it('starts counting again after a gap: only the days since the gap count', async () => {
    await studyOn(['2026-12-05', '2026-12-06', '2026-12-08', '2026-12-09', '2026-12-10']);
    expect((await readHome()).streak).toBe(3);
  });

  it('counts a day with only flashcards toward the streak, like a day of exams', async () => {
    await studyOn(['2026-12-08']);
    at('2026-12-09T21:00:00+08:00');
    await markCard();
    at('2026-12-10T07:00:00+08:00');
    await finishExam(3);
    expect((await readHome()).streak).toBe(3);
  });

  it('runs a streak across a leap day and a month end', async () => {
    await studyOn(['2028-02-27', '2028-02-28', '2028-02-29', '2028-03-01']);
    expect(await readHome()).toMatchObject({ today: '2028-03-01', streak: 4 });
  });

  it('runs a streak from 28 Feb to 1 Mar in a year with no leap day', async () => {
    await studyOn(['2027-02-27', '2027-02-28', '2027-03-01']);
    expect((await readHome()).streak).toBe(3);
  });

  it('runs a streak across a year end, from 11:59 PM on 31 Dec to just after midnight', async () => {
    at('2026-12-31T23:59:00+08:00');
    await markCard();
    at('2027-01-01T00:01:00+08:00');
    await markCard();
    expect(await readHome()).toMatchObject({ today: '2027-01-01', count: 1, streak: 2 });
  });
});

describe('the countdown across midnight (AC4.3, AC4.7, D10)', () => {
  it('moves from tomorrow to exam day to passed at each midnight, and never clears the date', async () => {
    await saveSettings({ examDate: '2026-12-11' });

    at('2026-12-10T23:59:59+08:00');
    expect((await readHome()).view?.exam).toMatchObject({ kind: 'tomorrow', title: 'Exam is tomorrow' });

    at('2026-12-11T00:00:00+08:00');
    expect((await readHome()).view?.exam).toMatchObject({ kind: 'today', title: 'Exam day' });

    at('2026-12-11T23:59:59+08:00');
    expect((await readHome()).view?.exam?.kind).toBe('today');

    at('2026-12-12T00:00:00+08:00');
    const passed = await readHome();
    expect(passed.view?.exam).toEqual({ kind: 'passed', text: 'Your exam date, 2026-12-11, has passed.' });
    // Only the note: it reads itself, so the card has no combined label.
    expect(passed.view?.accessibilityLabel).toBeNull();

    at('2027-03-01T09:00:00+08:00');
    expect((await files.readStudySettings()).examDate).toBe('2026-12-11');
    expect((await readHome()).view?.exam?.kind).toBe('passed');
  });

  it('counts whole days from 31 Dec to an exam on 1 Jan, whatever the hour', async () => {
    await saveSettings({ examDate: '2027-01-01' });
    at('2026-12-31T00:00:01+08:00');
    expect((await readHome()).view?.exam?.kind).toBe('tomorrow');
    at('2026-12-01T23:59:59+08:00');
    expect((await readHome()).view?.exam).toMatchObject({ kind: 'days', title: '31 days left' });
  });

  it('shows no card again once the student clears the passed date and has no goal (AC4.2)', async () => {
    await saveSettings({ examDate: '2026-12-01' });
    at('2026-12-10T09:00:00+08:00');
    expect((await readHome()).view?.exam?.kind).toBe('passed');
    await files.updateStudySettings((current) => ({ ...current, examDate: null }));
    expect((await readHome()).view).toBeNull();
  });
});

describe('the daily goal at its bounds (AC4.4)', () => {
  beforeEach(() => at('2026-12-10T10:00:00+08:00'));

  it('meets a goal of 1 with a single flashcard', async () => {
    await saveSettings({ dailyGoal: 1 });
    expect((await readHome()).view?.goal).toMatchObject({ count: 0, isMet: false });
    await markCard();
    expect((await readHome()).view?.goal).toMatchObject({ count: 1, goal: 1, isMet: true, progress: 1 });
  });

  it('meets a goal of 500 exactly at 500, and reads 501 of 500 over it with the bar full', async () => {
    await saveSettings({ dailyGoal: 500 });
    await finishExam(499);
    expect((await readHome()).view?.goal).toMatchObject({ count: 499, isMet: false });
    await markCard();
    expect((await readHome()).view?.goal).toMatchObject({ count: 500, isMet: true, progress: 1 });
    await markCard();
    const over = await readHome();
    expect(over.view?.goal).toMatchObject({ count: 501, goal: 500, isMet: true, progress: 1 });
    expect(over.view?.accessibilityLabel).toContain('501 of 500 questions today.');
  });

  it('never stores a goal of 0 or 501, so Home shows no goal row for them', async () => {
    await saveSettings({ dailyGoal: 0 });
    expect((await files.readStudySettings()).dailyGoal).toBeNull();
    await saveSettings({ dailyGoal: 501 });
    expect((await files.readStudySettings()).dailyGoal).toBeNull();
    expect((await readHome()).view).toBeNull();
  });
});
