import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleMockRequest, type MockContext } from '@/api/mock/mockServer';
import { ANA_ID, createSeedState, MOCK_LEVEL_CHANGE_POINTS } from '@/api/mock/mockState';
import { listQuestionContentKeysInTopic } from '@/db/repositories/questionContents';
import { readAllLocalTables } from '@/db/repositories/localData';
import { insertQuestion } from '@/db/repositories/questions';
import { insertTopic } from '@/db/repositories/topics';
import { seedPersonData } from '@/db/testing/backupFixtures';
import { buildMultipleQuestion, buildTopic } from '@/db/testing/fixtures';
import { openMigratedMemoryDatabase, type TestDatabase } from '@/db/testing/memoryDatabase';
import { findSubjectTemplates } from '@/features/templates/templateCatalog';
import { buildTemplateItemKey } from '@/features/templates/templateQuestions';
import { listFakeFiles, readFakeFile, resetFakeFileSystem, writeFakeFile } from '../../backup/__tests__/fakeFileSystem';

/**
 * QA, Addendum A (AC14, AC15): a level change from tap to phone, on the real account and points providers, a real SQLite database,
 * the study and preference files, and the dummy server with reviewer-api's level rules (one ledger row per idempotency key). Only
 * the wire is replaced: a test can lose the answer after the server has done the work, which is what a dropped connection does.
 */

const state = vi.hoisted(() => ({
  database: null as unknown,
  answerRequest: null as null | ((path: string, options: Record<string, unknown>) => Promise<unknown>),
  contexts: new Map<unknown, unknown>(),
  reminderCalls: [] as string[],
}));

vi.mock('react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react')>()),
  ...(await import('@/testing/hookHarness')).harnessHooks,
  useContext: (context: unknown) => state.contexts.get(context) ?? null,
}));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-file-system', () => import('../../backup/__tests__/fakeFileSystem'));
vi.mock('expo-crypto', async () => ({ randomUUID: (await import('node:crypto')).randomUUID }));
vi.mock('@/db/client', () => ({
  openDatabase: async () => state.database,
  queueWrite: async <T,>(work: (database: unknown) => Promise<T>) => work(state.database),
}));
vi.mock('@/api/client', () => ({ requestResult: (path: string, options: Record<string, unknown> = {}) => state.answerRequest?.(path, options) }));
vi.mock('@/notifications/examReminders', () => ({
  cancelAllExamReminders: async () => void state.reminderCalls.push('cancel all'),
  cancelExamReminders: async () => void state.reminderCalls.push('cancel'),
}));
vi.mock('@/features/backup/backupIdentity', () => ({ forgetBackupIdentity: async () => undefined }));
vi.mock('@/features/account/profilePhoto', () => ({ deleteAllPhotoFiles: () => undefined }));
vi.mock('@/features/tour/store', () => ({ forgetTourOnPhone: async () => undefined }));

const secureStore = new Map<string, string>();
vi.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => secureStore.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void secureStore.set(key, value),
  deleteItemAsync: async (key: string) => void secureStore.delete(key),
}));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { ApiError, OfflineError } = await import('@/api/errors');
const { saveToken } = await import('@/api/tokens');
const { PointsProvider, usePoints } = await import('@/state/PointsProvider');
const { AccountProvider, useAccount } = await import('@/state/AccountProvider');
const { useEducationLevelChange } = await import('../hooks/useEducationLevelChange');
const { importTemplateQuestions } = await import('@/features/templates/templateImportActions');
const { readPreferences } = await import('@/features/preferences/preferenceFiles');
const study = await import('@/features/study/studyFiles');

const COST_UNITS = MOCK_LEVEL_CHANGE_POINTS * 4;
const PREFERENCES_FILE = 'file:///documents/preferences/settings.json';

let database: TestDatabase;
let server: MockContext;
let token: string;
let network: 'up' | 'down' | 'loses the next level answer';
let levelKeys: string[];

const ana = () => server.state.users.find((user) => user.id === ANA_ID)!;
const levelCharges = () => server.state.transactions.filter((row) => row.type === 'education_level_change');

type ContextElement = { type: unknown; props: { value: unknown } };
/** The two providers as the app nests them, with what `useContext` would give the screens below. */
function openApp() {
  const app = renderHook(() => {
    publish(PointsProvider({ children: null }) as unknown as ContextElement);
    publish(AccountProvider({ children: null }) as unknown as ContextElement);
    return { account: useAccount(), points: usePoints() };
  });
  return app;
}
const publish = (element: ContextElement) => void state.contexts.set(element.type, element.props.value);

/** Opens the app (the launch restore, then the `/me` refresh) and the Settings level section. */
async function openSettings() {
  const app = openApp();
  await settle(200);
  const section = renderHook(useEducationLevelChange);
  /** Lets answers land, and redraws the section from the providers' new values as React would. */
  const land = async () => {
    await settle(200);
    section.rerender();
  };
  return { app, section, land };
}
/** The person kills the app: every screen and provider goes, the phone's storage stays. */
const closeApp = () => {
  cleanupHooks();
  state.contexts.clear();
};
const levelOf = (app: ReturnType<typeof openApp>) => {
  const { session } = app.result.account;
  return session.kind === 'signed_in' ? session.account.educationLevel : session.kind;
};

beforeEach(async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  secureStore.clear();
  resetFakeFileSystem();
  state.reminderCalls.length = 0;
  state.contexts.clear();
  levelKeys = [];
  network = 'up';
  let nextId = 0;
  server = { state: createSeedState(), createId: () => `server-${(nextId += 1)}`, now: () => new Date('2026-12-20T02:00:00Z') };
  token = (handleMockRequest(server, { method: 'POST', path: '/auth/login', query: new URLSearchParams(), body: { email: 'ana@example.com', password: 'reviewer123' }, token: null }).body as { result: { token: string } }).result.token;
  ana().educationLevel = 'elementary';
  ana().place = { code: '1381600000', city: 'Valenzuela City', province: null, region: 'National Capital Region (NCR)' };
  ana().balanceUnits = 400;

  state.answerRequest = async (path, options) => {
    if (network === 'down') throw new OfflineError();
    const headers = (options.headers ?? {}) as Record<string, string>;
    const isLevel = path === '/me/education-level';
    if (isLevel) levelKeys.push(headers['Idempotency-Key']);
    const answer = handleMockRequest(server, { method: (options.method as string) ?? 'GET', path, query: new URLSearchParams(), body: (options.body as Record<string, unknown>) ?? null, token, idempotencyKey: headers['Idempotency-Key'] ?? null });
    if (isLevel && network === 'loses the next level answer') {
      network = 'up';
      throw new OfflineError('timeout');
    }
    const body = answer.body as { success: boolean; code?: string; message?: string; result?: unknown };
    if (!body.success) throw new ApiError(answer.status, body.code as never, body.message ?? '');
    return body.result;
  };

  database = await openMigratedMemoryDatabase();
  state.database = database;
  await seedPersonData(database);
  await database.runAsync('UPDATE profile SET account_id = ?', ANA_ID);
  await saveToken(token);
  secureStore.set('reviewer.account', JSON.stringify({ id: ANA_ID, email: 'ana@example.com', firstName: 'Ana', lastName: 'Reyes', placeCode: '1381600000', educationLevel: 'elementary', educationLevelOther: null }));
});
afterEach(() => {
  closeApp();
  vi.restoreAllMocks();
});

describe('a level change charges 50 points once (AC15)', () => {
  it('takes 50 points and shows the new level and balance, however fast Yes is tapped twice', async () => {
    const { app, section, land } = await openSettings();
    expect(levelOf(app)).toBe('elementary');
    section.result.choose({ level: 'high_school', otherText: null });
    const { confirm } = section.result;
    await Promise.all([confirm(), confirm()]);
    await land();
    expect(levelKeys).toHaveLength(1);
    expect(levelCharges().map((row) => row.units)).toEqual([-COST_UNITS]);
    expect(ana().balanceUnits).toBe(400 - COST_UNITS);
    expect(levelOf(app)).toBe('high_school');
    expect(app.result.points.balanceUnits).toBe(400 - COST_UNITS);
    expect(section.result.asked).toBeNull();
  });

  it('sends the same key again when the answer was lost, so the retry is not charged', async () => {
    const { app, section, land } = await openSettings();
    section.result.choose({ level: 'high_school', otherText: null });
    network = 'loses the next level answer';
    await section.result.confirm();
    await land();
    expect(levelCharges()).toHaveLength(1);
    expect(levelOf(app)).toBe('elementary');
    expect(section.result.asked).not.toBeNull();
    expect(section.result.errorMessage).not.toBeNull();

    await section.result.confirm();
    await land();
    expect(levelKeys).toHaveLength(2);
    expect(new Set(levelKeys).size).toBe(1);
    expect(levelCharges()).toHaveLength(1);
    expect(levelOf(app)).toBe('high_school');
    expect(app.result.points.balanceUnits).toBe(400 - COST_UNITS);
  });

  it('keeps the key when the modal was closed with No after a lost answer and the same level is picked again', async () => {
    const { section, land } = await openSettings();
    section.result.choose({ level: 'high_school', otherText: null });
    network = 'loses the next level answer';
    await section.result.confirm();
    section.result.dismiss();
    section.result.choose({ level: 'high_school', otherText: null });
    await section.result.confirm();
    await land();
    expect(new Set(levelKeys).size).toBe(1);
    expect(levelCharges()).toHaveLength(1);
  });

  it('is not charged again when another level is picked after a lost answer: the phone learns the real level first', async () => {
    const { app, section, land } = await openSettings();
    section.result.choose({ level: 'high_school', otherText: null });
    network = 'loses the next level answer';
    await section.result.confirm();
    section.result.dismiss();
    section.result.choose({ level: 'college', otherText: null });
    await section.result.confirm();
    await land();
    expect(levelCharges()).toHaveLength(1);
    expect(levelOf(app)).toBe('high_school');
    expect(app.result.points.balanceUnits).toBe(400 - COST_UNITS);
    expect(section.result.errorMessage).not.toBeNull();
  });

  it('shows the new level and balance at the next online open when the app closed after the charge, and keeps them offline after that', async () => {
    const { section } = await openSettings();
    section.result.choose({ level: 'high_school', otherText: null });
    network = 'loses the next level answer';
    await section.result.confirm();
    closeApp();

    network = 'down';
    const offline = await openSettings();
    expect(levelOf(offline.app)).toBe('elementary');
    closeApp();

    network = 'up';
    const online = await openSettings();
    expect(levelOf(online.app)).toBe('high_school');
    expect(online.app.result.points.balanceUnits).toBe(400 - COST_UNITS);
    expect(levelCharges()).toHaveLength(1);
    closeApp();

    network = 'down';
    const again = await openSettings();
    expect(levelOf(again.app)).toBe('high_school');
    expect(again.app.result.points.balanceUnits).toBe(400 - COST_UNITS);
  });

  it('sends nothing with 49.75 points, and says how much is missing', async () => {
    ana().balanceUnits = COST_UNITS - 1;
    const { app, section } = await openSettings();
    section.result.choose({ level: 'high_school', otherText: null });
    expect(section.result.shortByUnits).toBe(1);
    await section.result.confirm();
    expect(levelKeys).toEqual([]);
    expect(levelOf(app)).toBe('elementary');
    expect(ana().balanceUnits).toBe(COST_UNITS - 1);
  });

  it('goes through with exactly 50 points and leaves 0', async () => {
    ana().balanceUnits = COST_UNITS;
    const { app, section, land } = await openSettings();
    section.result.choose({ level: 'college', otherText: null });
    expect(section.result.shortByUnits).toBe(0);
    await section.result.confirm();
    await land();
    expect(ana().balanceUnits).toBe(0);
    expect(app.result.points.balanceUnits).toBe(0);
    expect(levelOf(app)).toBe('college');
  });

  it('changes nothing when the server refuses a balance the phone thought was enough', async () => {
    const { app, section, land } = await openSettings();
    ana().balanceUnits = 40;
    const before = await readAllLocalTables(database);
    section.result.choose({ level: 'high_school', otherText: null });
    await section.result.confirm();
    await land();
    expect(section.result.shortByUnits).toBeGreaterThan(0);
    expect(levelOf(app)).toBe('elementary');
    expect(ana()).toMatchObject({ educationLevel: 'elementary', balanceUnits: 40 });
    expect(levelCharges()).toEqual([]);
    expect(await readAllLocalTables(database)).toEqual(before);
  });

  it('asks and charges nothing for the same level, and an edited Other text is free', async () => {
    ana().educationLevel = 'other';
    ana().educationLevelOther = 'Driving';
    const { app, section, land } = await openSettings();
    section.result.choose({ level: 'other', otherText: 'Driving' });
    expect(section.result.asked).toBeNull();
    expect(levelKeys).toEqual([]);
    section.result.choose({ level: 'other', otherText: 'TESDA' });
    await land();
    expect(section.result.asked).toBeNull();
    expect(ana()).toMatchObject({ educationLevelOther: 'TESDA', balanceUnits: 400 });
    expect(levelOf(app)).toBe('other');
  });
});

/** Everything a person made on this phone: the SQLite tables a backup holds, the notices, and the study files. */
async function readStudyData() {
  const files = listFakeFiles('file:///documents/study/').sort();
  return {
    tables: await readAllLocalTables(database),
    notices: await database.getAllAsync('SELECT * FROM notices ORDER BY id'),
    files: files.map((uri) => [uri, readFakeFile(uri)]),
  };
}

async function addStudyFilesAndNotice() {
  await study.recordStudyActivity({ day: '2026-12-19', examItems: 12, cards: 30 });
  await study.saveFlashcardMark('topic-1', 'q-multiple', true);
  await database.runAsync("INSERT INTO notices (id, kind, title, body, url, fire_at) VALUES ('exam:1', 'exam', 'Exam soon', 'Second quiz', '/exams', 1)");
}

describe('a level change keeps everything (AC14)', () => {
  it('leaves topics, questions, exams, attempts, answers, reminders, notices, flashcard marks and the study log as they were', async () => {
    await addStudyFilesAndNotice();
    const before = await readStudyData();
    expect(before.tables.attempt_answers).toHaveLength(1);
    expect(before.tables.exam_attempts.map((row) => row.notification_id)).toContain('notification-on-the-old-phone');
    expect(before.notices).toHaveLength(1);
    expect(before.files).toHaveLength(2);

    const { app, section, land } = await openSettings();
    section.result.choose({ level: 'high_school', otherText: null });
    await section.result.confirm();
    await land();
    expect(levelOf(app)).toBe('high_school');
    expect(await readStudyData()).toEqual(before);
    expect(state.reminderCalls).toEqual([]);
  });

  it('lets High School questions into the old Elementary topic, beside the Elementary ones', async () => {
    await insertTopic(database, buildTopic({ id: 'grade-6', title: 'Grade 6' }));
    const elementary = (findSubjectTemplates('el-mathematics', null)?.templates ?? []).flatMap((template) => template.items).slice(0, 20);
    await importTemplateQuestions('grade-6', elementary);
    const { section, land } = await openSettings();
    section.result.choose({ level: 'high_school', otherText: null });
    await section.result.confirm();
    await land();

    const highSchool = (findSubjectTemplates('hs-science', null)?.templates ?? []).flatMap((template) => template.items).slice(0, 20);
    expect(await importTemplateQuestions('grade-6', highSchool)).toEqual({ status: 'imported', count: 20 });
    const held = new Set(await listQuestionContentKeysInTopic(database, 'grade-6'));
    expect([...elementary, ...highSchool].every((item) => held.has(buildTemplateItemKey(item)))).toBe(true);
    expect(held.size).toBe(40);
  });
});

describe('a pendingLevelReset left by an older build', () => {
  it.each([
    ['for this account', { accountId: ANA_ID, level: 'high_school', otherText: null, idempotencyKey: 'old-key' }],
    ['already half done', { accountId: ANA_ID, level: 'elementary', otherText: null, idempotencyKey: 'old-key', erasedAt: 1_000 }],
    ['of another account', { accountId: 'someone-else', level: 'college', otherText: null, idempotencyKey: 'old-key' }],
  ])('erases nothing and charges nothing at open or at the next change (%s)', async (_name, pendingLevelReset) => {
    await addStudyFilesAndNotice();
    await insertQuestion(database, buildMultipleQuestion({ id: 'own-extra', question: 'Mine?', sortingOrder: 9 }), 1_000);
    writeFakeFile(PREFERENCES_FILE, JSON.stringify({ version: 1, inspiration: { isOn: false }, pendingLevelReset }));
    const before = await readStudyData();

    const { section, land } = await openSettings();
    expect((await readPreferences()).inspiration.isOn).toBe(false);
    await land();
    expect(await readStudyData()).toEqual(before);
    expect(levelKeys).toEqual([]);

    section.result.choose({ level: 'college', otherText: null });
    await section.result.confirm();
    await land();
    expect(await readStudyData()).toEqual(before);
    expect(levelCharges()).toHaveLength(1);
    expect(levelKeys).not.toContain('old-key');
  });
});
