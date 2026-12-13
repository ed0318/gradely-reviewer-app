import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * T7b (docs/specs/reviewer-query-layer-qa.md §5.2, ACs B1, B2, B3, B4): every Wave B screen mounted with its real
 * hooks over one real SQLite database, every save made through its real action, then every screen visited in turn.
 * A screen behind a save reads nothing (and does not render unless updated in place); on its next visit it reads
 * once if the save marked it stale, else nothing (the `always` queries read once on every visit). Take and Results
 * are never read again by an exam save. No read or save touches the network.
 */

const state = vi.hoisted(() => ({ database: null as unknown }));
/** Turns every `read*` export into a spy that still reads (a mock factory cannot import src/testing/everyQueryScreen.ts, which imports these modules). */
const reads = vi.hoisted(() => ({
  wrap: <M extends object>(real: M): M =>
    Object.fromEntries(
      Object.entries(real).map(([name, value]) => [name, typeof value === 'function' && /^read[A-Z]/.test(name) ? vi.fn(value as (...args: never[]) => unknown) : value]),
    ) as M,
}));
vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('expo-file-system', () => import('@/features/backup/__tests__/fakeFileSystem'));
vi.mock('expo-sharing', () => ({ isAvailableAsync: async () => true, shareAsync: async () => undefined }));
vi.mock('@/features/backup/backupFiles', () => ({ listBackups: vi.fn(async () => []) }));
vi.mock('@/features/backup/cloudStatus', () => ({ readCloudStatus: vi.fn(async () => null), readIsCloudOn: vi.fn(async () => true) }));
vi.mock('expo-crypto', async () => ({ randomUUID: (await import('node:crypto')).randomUUID }));
vi.mock('@/db/client', () => ({
  openDatabase: async () => state.database,
  queueWrite: async <T,>(work: (database: unknown) => Promise<T>) => work(state.database),
}));
vi.mock('@/state/PointsProvider', () => ({ usePoints: () => ({ applyServerBalance: vi.fn() }) }));
vi.mock('@/features/points/queries', () => ({ readServerBalance: vi.fn(async () => ({ checkedAt: 0 })) }));
vi.mock('@/api/points', () => ({ chargeExam: vi.fn(async () => Promise.reject(new Error('Wave B never charges'))) }));
vi.mock('@/api/serverReachability', () => ({ canReachServer: vi.fn(async () => false) }));
vi.mock('@/features/points/actions', () => ({ checkLowPoints: vi.fn() }));
vi.mock('@/features/backup/actions', () => ({ saveAutoBackupSetting: vi.fn(async () => true) }));
vi.mock('@/notifications/examReminders', () => ({ cancelExamReminders: vi.fn(), listHeldReminderIds: vi.fn(async () => []), scheduleExamReminder: vi.fn() }));
vi.mock('@/notifications/notificationPermission', () => ({ readNotificationPermission: vi.fn(async () => 'granted'), requestNotificationPermission: vi.fn(async () => 'granted') }));
vi.mock('@/devLog/actionLog', () => ({ logAction: vi.fn() }));
// Every screen query module, with its `read*` functions turned into spies that still read the database.
vi.mock('@/features/topics/queries', async (original) => reads.wrap(await original<object>()));
vi.mock('@/features/questions/queries', async (original) => reads.wrap(await original<object>()));
vi.mock('@/features/flashcards/deckQueries', async (original) => reads.wrap(await original<object>()));
vi.mock('@/features/exams/queries', async (original) => reads.wrap(await original<object>()));
vi.mock('@/features/exams/attemptQueries', async (original) => reads.wrap(await original<object>()));
vi.mock('@/features/examDetail/queries', async (original) => reads.wrap(await original<object>()));
vi.mock('@/features/progress/queries', async (original) => reads.wrap(await original<object>()));
vi.mock('@/features/study/queries', async (original) => reads.wrap(await original<object>()));
vi.mock('@/features/tour/queries', async (original) => reads.wrap(await original<object>()));
vi.mock('@/features/backup/queries', async (original) => reads.wrap(await original<object>()));
vi.mock('@/features/points/lowPointsQueries', async (original) => reads.wrap(await original<object>()));

const { settle, cleanupHooks } = await import('@/testing/hookHarness');
const { router } = await import('@/testing/expoRouterStub');
const { resetFakeFileSystem } = await import('@/features/backup/__tests__/fakeFileSystem');
const { openMigratedMemoryDatabase } = await import('@/db/testing/memoryDatabase');
const { insertTopic } = await import('@/db/repositories/topics');
const { buildMultipleQuestion, buildTopic } = await import('@/db/testing/fixtures');
const { insertQuestionInSection } = await import('@/db/repositories/questions');
const { invalidateQueries } = await import('@/lib/query');
const screenMount = await import('@/testing/everyQueryScreen');
const { IDS, SCREEN_NAMES, SCREEN_READS, ALWAYS_READS, countReads, readsSince, openEveryScreen, seedPhone } = screenMount;
const topicActions = await import('@/features/topics/actions');
const questionActions = await import('@/features/questions/actions');
const { removeExam, savePendingExam } = await import('@/features/exams/actions');
const { submitAttempt } = await import('@/features/exams/attemptActions');
const { saveDailyGoal } = await import('@/features/study/studySettingsActions');
const { recordStudyActivity } = await import('@/features/study/studyFiles');
const { toManilaDay } = await import('@/features/study/studyCalendar');
const { announceTopicsChanged } = await import('@/features/topics/topicsChangeSignal');
const { announceExamsChanged } = await import('@/features/exams/examsChangeSignal');
const { announceBackupsChanged } = await import('@/features/backup/backupChangeSignal');

type ScreenName = (typeof SCREEN_NAMES)[number];
type ReadName = ReturnType<typeof screenMount.countReads> extends Record<infer K, number> ? K : never;
type Reads = Partial<Record<ReadName, number>>;

let fetchSpy: ReturnType<typeof vi.spyOn>;
beforeEach(async () => {
  vi.clearAllMocks();
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Wave B must not reach the network'));
  resetFakeFileSystem();
  const database = await openMigratedMemoryDatabase();
  state.database = database;
  await seedPhone(database);
});
afterEach(() => {
  cleanupHooks();
  vi.restoreAllMocks();
});

/** Opens every screen (one read per query: B1), with `front` in front. */
async function openPhone(front: ScreenName) {
  const phone = openEveryScreen(front);
  await settle(60);
  const opened = countReads();
  for (const name of Object.keys(opened) as ReadName[]) expect({ [name]: opened[name] }).toEqual({ [name]: 1 });
  return phone;
}

/**
 * Visits every route screen in turn and returns the reads each visit made. `stale` lists the queries the save marked
 * stale behind the screen in front; each of those reads once, the `always` ones once, everything else 0.
 */
async function visitEveryScreen(phone: ReturnType<typeof openEveryScreen>, stale: readonly ReadName[]) {
  for (const name of SCREEN_NAMES) {
    if (name === 'tour') continue;
    // The screen already in front is not coming back, so its `always` queries have no return to read on.
    const isReturn = phone.front() !== name;
    const before = countReads();
    phone.show(name);
    await settle(60);
    const expected = Object.fromEntries(
      SCREEN_READS[name].filter((read) => stale.includes(read) || (isReturn && ALWAYS_READS.includes(read))).map((read) => [read, 1]),
    );
    expect({ visit: name, reads: readsSince(before) }).toEqual({ visit: name, reads: expected });
  }
}

/** The save itself: only `now` reads happen while the screen in front stays there, and only `inPlace` screens behind render. */
async function save(phone: ReturnType<typeof openEveryScreen>, run: () => Promise<unknown>, expected: { now: Reads; inPlace: ScreenName[]; front: ScreenName }) {
  const renders = phone.renderCounts();
  const before = countReads();
  await run();
  await settle(60);
  expect(readsSince(before)).toEqual(expected.now);
  const after = phone.renderCounts();
  const readNow = new Set(Object.keys(expected.now));
  const rendered = SCREEN_NAMES.filter(
    (name) => name !== expected.front && after[name] !== renders[name] && !SCREEN_READS[name].some((read) => readNow.has(read)),
  );
  expect(rendered.sort()).toEqual([...expected.inPlace].sort());
}

const TOPICS_STALE: ReadName[] = ['topicSummary', 'questionList', 'flashcards', 'examChoice'];
const EXAMS_STALE: ReadName[] = ['reviewed', 'pendingCharges', 'upNext', 'examsList', 'lastTaken', 'examChoice', 'topicSummary', 'examDetail', 'examScores', 'weakSpots'];

describe('topic and question saves, then every screen (B1 rows)', () => {
  it('a new topic is at the top of Home and the Topics tab with no read; the tour ticks; the topic screens read once on return', async () => {
    const phone = await openPhone('topicsTab');
    await save(phone, () => topicActions.createTopic({ title: 'Agham 🔬 ñ', subject: 'Science', directions: '' }, 9_000), {
      now: { tour: 1 },
      inPlace: ['home'],
      front: 'topicsTab',
    });
    expect(phone.screens.home.result.topics.items[0].title).toBe('Agham 🔬 ñ');
    expect(phone.screens.topicsTab.result.items.map((topic) => topic.title)).toEqual(['Agham 🔬 ñ', 'Kasaysayan 📚', 'Señora Ñañez: Pagbasa']);
    await visitEveryScreen(phone, TOPICS_STALE);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('a rename shows in both lists and the header with no read; the exam, flashcards, picker and Weak spots read the new title once', async () => {
    const phone = await openPhone('topic');
    await save(phone, () => topicActions.renameTopic(IDS.topic, { title: 'Pagbasa at Pagsulat', subject: 'Filipino', directions: '' }, 9_000), {
      now: {},
      inPlace: ['home', 'topicsTab'],
      front: 'topic',
    });
    const summary = phone.screens.topic.result.summary.state;
    expect(summary.status === 'ready' && summary.topic.title).toBe('Pagbasa at Pagsulat');
    expect(phone.screens.home.result.topics.items[0].title).toBe('Pagbasa at Pagsulat');
    await visitEveryScreen(phone, ['examChoice', 'flashcards', 'examsList', 'examDetail', 'examScores', 'weakSpots']);
    const detail = phone.screens.detail.result.load;
    expect(detail.status === 'ready' && detail.topicTitle).toBe('Pagbasa at Pagsulat');
    const deck = phone.screens.flashcards.result.data;
    expect(deck.status === 'ready' && deck.topic.title).toBe('Pagbasa at Pagsulat');
  });

  it('a new question is in the list with no read; the header (in front) and tour read at once, the counts on return', async () => {
    const phone = await openPhone('topic');
    await save(phone, () => questionActions.addBlankQuestion(IDS.topic, 9_000), { now: { topicSummary: 1, tour: 1 }, inPlace: [], front: 'topic' });
    expect(phone.screens.topic.result.questions.rows).toHaveLength(5);
    await visitEveryScreen(phone, ['homeTopics', 'topicsTab', 'examChoice', 'flashcards']);
    expect(phone.screens.home.result.topics.items.find((topic) => topic.id === IDS.topic)?.questionCount).toBe(5);
  });

  it('a saved question is in the editor and the list with no read; the topic lists, picker and deck read once on return', async () => {
    const phone = await openPhone('editor');
    const held = phone.screens.editor.result.question;
    if (!held) throw new Error('editor has no question');
    await save(phone, () => questionActions.saveQuestion({ ...held, question: 'Alin ang gumagawa ng ATP? ñ' }, 9_000), {
      now: {},
      inPlace: ['topic'],
      front: 'editor',
    });
    expect(phone.screens.topic.result.questions.rows.find((row) => row.question.id === IDS.question)?.question.question).toBe('Alin ang gumagawa ng ATP? ñ');
    await visitEveryScreen(phone, ['homeTopics', 'topicsTab', 'examChoice', 'flashcards']);
  });

  it('a move swaps the rows with no read; the deck, the topic lists and the picker read once on return (review fix)', async () => {
    // A move stays inside its section (one question type), so the section needs two questions, added the way the app adds one.
    await insertQuestionInSection(state.database as Parameters<typeof insertQuestionInSection>[0], buildMultipleQuestion({ id: 'q-multiple-2', topicId: IDS.topic }), 1_000);
    const phone = await openPhone('topic');
    const firstTwo = () => phone.screens.topic.result.questions.rows.filter((row) => row.question.type === 'multiple').map((row) => row.question.id);
    expect(firstTwo()).toEqual([IDS.question, 'q-multiple-2']);
    await save(phone, async () => expect(await questionActions.moveQuestion('q-multiple-2', -1, 9_000)).toBe(true), { now: {}, inPlace: [], front: 'topic' });
    expect(firstTwo()).toEqual(['q-multiple-2', IDS.question]);
    await visitEveryScreen(phone, ['homeTopics', 'topicsTab', 'examChoice', 'flashcards']);
  });

  it('deleting a topic with an exam: gone from both lists with no read; exams, Home, Progress and detail read once; Take and Results never', async () => {
    const phone = await openPhone('topic');
    await save(phone, () => topicActions.removeTopic(IDS.topic), { now: { topicSummary: 1, questionList: 1, tour: 1 }, inPlace: ['home', 'topicsTab'], front: 'topic' });
    expect(phone.screens.topic.result.summary.state.status).toBe('missing');
    expect(phone.screens.topicsTab.result.items.map((topic) => topic.id)).toEqual([IDS.otherTopic]);
    // The topic screen was in front and has read already: it is not stale on its next visit.
    await visitEveryScreen(phone, [...TOPICS_STALE, ...EXAMS_STALE].filter((read) => read !== 'topicSummary' && read !== 'questionList'));
    const detail = phone.screens.detail.result.load;
    expect(detail.status === 'ready' && detail.topicTitle).toBeNull();
    expect(router.replace).not.toHaveBeenCalled();
  });
});

describe('exam saves, then every screen (B2 rows, G2)', () => {
  it('submitting from Take: Take and Results read nothing and nothing navigates; every exam screen reads once on return', async () => {
    const phone = await openPhone('take');
    const take = phone.screens.take.result;
    if (take.status !== 'ready') throw new Error(`take is ${take.status}`);
    await save(phone, () => submitAttempt(IDS.taking, take.questions, {}, 30), { now: { tour: 1 }, inPlace: [], front: 'take' });
    expect(phone.screens.take.result.status).toBe('ready');
    await visitEveryScreen(phone, EXAMS_STALE);
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('marking an essay: the score moves on Results with no read; the exam screens read once on return', async () => {
    const phone = await openPhone('results');
    phone.screens.results.result.markEssay(IDS.essay, true);
    await save(phone, async () => undefined, { now: { tour: 1 }, inPlace: [], front: 'results' });
    expect(phone.screens.results.result.summary).toMatchObject({ score: 3, totalPoints: 3 });
    await visitEveryScreen(phone, EXAMS_STALE);
    expect(phone.screens.results.result.summary).toMatchObject({ score: 3, totalPoints: 3 });
  });

  it('a new exam saved with its charge still pending: the picker (in front) and the tour read at once, every exam screen once on return', async () => {
    const phone = await openPhone('newExam');
    const plan = { examName: 'Pagbasa 2', topicId: IDS.topic, itemCount: 2, shuffleQuestions: false, shuffleChoices: false, schedule: null };
    await save(phone, () => savePendingExam(plan, 9_000), { now: { examChoice: 1, tour: 1 }, inPlace: [], front: 'newExam' });
    await visitEveryScreen(phone, EXAMS_STALE.filter((read) => read !== 'examChoice'));
    expect(phone.screens.home.result.pending.count).toBe(1);
    const summary = phone.screens.topic.result.summary.state;
    expect(summary.status === 'ready' && summary.examCount).toBe(2);
  });

  it('deleting an exam from its detail: the Exams tab drops it with no read, the detail (about to leave) is not read; the rest once on return', async () => {
    const phone = await openPhone('detail');
    await save(phone, () => removeExam(IDS.exam), { now: { tour: 1 }, inPlace: ['examsTab'], front: 'detail' });
    expect(phone.screens.examsTab.result.pages.rows).toEqual([]);
    await visitEveryScreen(phone, EXAMS_STALE.filter((read) => read !== 'examsList' && read !== 'examDetail' && read !== 'examScores'));
  });
});

describe('study saves (B3)', () => {
  it('a daily goal saved in Settings shows in Settings and on Home with no read', async () => {
    const phone = await openPhone('settings');
    await save(phone, () => saveDailyGoal(25), { now: {}, inPlace: ['home'], front: 'settings' });
    expect(phone.screens.settings.result.study.settings.dailyGoal).toBe(25);
    expect(phone.screens.home.result.study.settings.dailyGoal).toBe(25);
    await visitEveryScreen(phone, []);
  });

  it('a flashcard marked today: Home and Settings read once on return, and Home counts it', async () => {
    const phone = await openPhone('flashcards');
    await save(phone, () => recordStudyActivity({ day: toManilaDay(Date.now()), cards: 1 }), { now: {}, inPlace: [], front: 'flashcards' });
    await visitEveryScreen(phone, ['studySettings']);
    expect(phone.screens.home.result.study.count).toBe(1);
  });
});

describe('nothing saved, and a restore (B1, B4)', () => {
  it('a second round of visits with nothing saved reads only the always queries', async () => {
    const phone = await openPhone('home');
    await visitEveryScreen(phone, []);
    await visitEveryScreen(phone, []);
    expect(phone.setsAfterUnmount()).toBe(0);
  });

  it('after a restore (the three announcements, then every query) each screen behind reads exactly once and shows the restored phone', async () => {
    const phone = await openPhone('settings');
    const restored = await openMigratedMemoryDatabase();
    await insertTopic(restored, buildTopic({ id: 'topic-restored', title: 'Mula sa backup ñ', updatedAt: 3_000 }));
    state.database = restored;
    // The tail of restoreBackupFile, in its order (pinned by backup/__tests__/actions.test.ts). The four calls run in
    // one task, so React batches the marks of the screen in front into one read; the harness renders on every set and
    // reads once per mark (the earlier ones dropped as superseded), so only which queries read is checked here.
    const renders = phone.renderCounts();
    const before = countReads();
    announceTopicsChanged();
    announceExamsChanged();
    announceBackupsChanged();
    invalidateQueries();
    await settle(60);
    expect(Object.keys(readsSince(before)).sort()).toEqual(['backupSetting', 'lowPointsAlert', 'studySettings', 'tour']);
    const after = phone.renderCounts();
    expect(SCREEN_NAMES.filter((name) => name !== 'settings' && name !== 'tour' && after[name] !== renders[name])).toEqual([]);
    expect(phone.screens.settings.result.backup).toBeDefined();
    // Settings was in front and has read already; every other screen reads each of its queries once.
    const everyRead = (Object.keys(countReads()) as ReadName[]).filter((read) => read !== 'studySettings' && read !== 'backupSetting');
    await visitEveryScreen(phone, everyRead);
    expect(phone.screens.home.result.topics.items.map((topic) => topic.title)).toEqual(['Mula sa backup ñ']);
    expect(phone.screens.examsTab.result.pages.rows).toEqual([]);
    expect(phone.screens.detail.result.load.status).toBe('missing');
    expect(phone.screens.take.result.status).toBe('missing');
    expect(phone.screens.tour.result).toMatchObject({ topicCount: 1 });
    await visitEveryScreen(phone, []);
  });
});
