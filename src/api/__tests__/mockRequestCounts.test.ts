import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { registerConfirmed } from '@/testing/registerConfirmed';

/** A grown-up's birth month and year: 13 and up whatever day the test runs. */
const ADULT = { birthYear: 1990, birthMonth: 6, isGuardianAgreed: false };

/**
 * AC17 and AC18 in mock mode: the real client and the dummy server, counting the
 * `[api]` lines a flow prints. Each step fires exactly the requests the spec's
 * per-screen request map lists, and the charge answer carries the sendable number.
 */

const secureStore = new Map<string, string>();
vi.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => secureStore.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => {
    secureStore.set(key, value);
  },
  deleteItemAsync: async (key: string) => {
    secureStore.delete(key);
  },
}));
let savedState: unknown = null;
let idCounter = 0;

beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv('EXPO_PUBLIC_API_MOCK', '1');
  vi.stubEnv('EXPO_PUBLIC_API_URL', '');
  vi.stubGlobal('__DEV__', true);
  vi.useFakeTimers({ shouldAdvanceTime: true, advanceTimeDelta: 400 });
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  secureStore.clear();
  savedState = null;
  (await import('../mock/mockTransport')).configureMockServer({
    store: { load: () => savedState as never, save: (state) => (savedState = JSON.parse(JSON.stringify(state))) },
    createId: () => `mock-id-${++idCounter}`,
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

/** The request lines printed since the last call, with the timings taken off. */
function takeRequestLines(): string[] {
  const calls = vi.mocked(console.log).mock.calls.map((call) => String(call[0]));
  vi.mocked(console.log).mockClear();
  return calls.filter((line) => line.startsWith('[api]')).map((line) => line.replace(/ \d+ms/, ''));
}
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('requests per step, in mock mode', () => {
  it('AC17: sign-in, products for the Points tab and Buy, and a charge fire only what the map lists', async () => {
    const { signIn } = await import('../auth');
    const { chargeExam } = await import('../points');
    const { loadProducts } = await import('@/features/points/productsCache');

    await signIn('ana@example.com', 'reviewer123');
    await flush();
    expect(takeRequestLines()).toEqual(['[api] POST /auth/login 200']);

    // The Points tab, then Buy, then the not-enough-points sheet: one /products between them.
    await loadProducts();
    await loadProducts();
    await loadProducts();
    await flush();
    expect(takeRequestLines()).toEqual(['[api] GET /products 200 · 4 rows']);

    // A charge is one request; nothing else follows it.
    await chargeExam({ idempotencyKey: 'key-ac17', examName: 'Drill', itemCount: 30 });
    await flush();
    expect(takeRequestLines()).toEqual(['[api] POST /exams/charge 201 · charged 30u, balance 538u, sendable 538u']);
  });

  it('AC18: the charge answer carries the server\'s sendable number, and a replay says so', async () => {
    const { signIn } = await import('../auth');
    const { chargeExam } = await import('../points');
    await signIn('ana@example.com', 'reviewer123');

    const first = await chargeExam({ idempotencyKey: 'key-ac18', examName: 'Drill', itemCount: 30 });
    expect(first).toMatchObject({ balanceUnits: 538, sendableUnits: 538, isReplay: false });
    const again = await chargeExam({ idempotencyKey: 'key-ac18', examName: 'Drill', itemCount: 30 });
    expect(again).toMatchObject({ balanceUnits: 538, sendableUnits: 538, isReplay: true });
    await flush();
    expect(takeRequestLines().at(-1)).toBe('[api] POST /exams/charge 200 · charged 30u, balance 538u, sendable 538u, replay');
  });

  it('AC17: register is one auth call, the code is one more, and the backup-key prefetch is one more', async () => {
    const { register, verifyEmail } = await import('../auth');
    const { fetchBackupKey } = await import('../backupKey');

    const outcome = await register({ email: 'new@example.com', password: 'reviewer123', declaredAge: ADULT });
    expect(outcome).toEqual({ kind: 'needsVerification', email: 'new@example.com' });
    await flush();
    expect(takeRequestLines()).toEqual(['[api] POST /auth/register 201']);

    await verifyEmail('new@example.com', '123456');
    await flush();
    expect(takeRequestLines()).toEqual(['[api] POST /auth/verify-email 200']);

    await fetchBackupKey();
    await flush();
    expect(takeRequestLines()).toEqual(['[api] GET /account/backup-key 200']);
  });

  it('AC17: Points › History is one request per open, page, sort and search, and the search words never reach the log', async () => {
    const { signIn } = await import('../auth');
    const { listPointTransactions } = await import('../points');
    await signIn('ana@example.com', 'reviewer123');
    takeRequestLines();

    await listPointTransactions({ page: 1 });
    await listPointTransactions({ page: 2 });
    await listPointTransactions({ page: 1, sort: 'oldest' });
    await listPointTransactions({ page: 1, search: 'Anatomy Ñiño' });
    await flush();

    const lines = takeRequestLines();
    expect(lines).toHaveLength(4);
    expect(lines.every((line) => line.startsWith('[api] GET /points/transactions?'))).toBe(true);
    expect(lines[0]).toMatch(/page=1.* 200 · 10 rows, page 1\/\d+$/);
    expect(lines[1]).toMatch(/page=2.* 200 · \d+ rows?, page 2\/\d+$/);
    expect(lines[2]).toMatch(/sort=oldest/);
    expect(lines[3]).toMatch(/search=…/);
    expect(lines[3]).not.toMatch(/Anatomy|%C3%91|Ñ/i);
  });

  it('AC17: Send › Check and Send › Confirm are one request each, and a refusal is one line with its code', async () => {
    const { signIn } = await import('../auth');
    const { previewTransfer, sendPoints } = await import('../pointTransfers');
    await signIn('ana@example.com', 'reviewer123');
    takeRequestLines();

    await previewTransfer({ recipientPublicId: 'BenC4k9', points: 5 });
    await flush();
    expect(takeRequestLines()).toEqual(['[api] POST /points/transfers/preview 200']);

    const sent = await sendPoints({ idempotencyKey: 'key-send-1', recipientPublicId: 'BenC4k9', points: 5 });
    await flush();
    expect(takeRequestLines()).toEqual([`[api] POST /points/transfers 201 · balance ${sent.balanceUnits}u, sendable ${sent.sendableUnits}u`]);

    await expect(previewTransfer({ recipientPublicId: 'zzzzzzz', points: 5 })).rejects.toMatchObject({ code: 'recipient_not_found' });
    await flush();
    const refusal = takeRequestLines();
    expect(refusal).toEqual(['[api] POST /points/transfers/preview 404 · recipient_not_found']);
    expect(refusal.join('\n')).not.toContain('zzzzzzz');
  });

  it('AC17: forgot and reset password are one request per submit', async () => {
    const { requestPasswordReset, resetPassword } = await import('../auth');

    await requestPasswordReset('ben@example.com');
    await resetPassword({ email: 'ben@example.com', code: '123456', password: 'reviewer456' });
    await flush();
    const lines = takeRequestLines();
    expect(lines).toEqual(['[api] POST /auth/password/forgot 200', '[api] POST /auth/password/reset 200']);
    expect(lines.join('\n')).not.toContain('ben@');
  });

  it('AC17: profile save and the purchase check are one request each, and their answers carry the balance', async () => {
    const { signIn, updateAccountProfile } = await import('../auth');
    const { refreshPurchases } = await import('../purchases');
    await signIn('ben@example.com', 'reviewer123');
    takeRequestLines();

    await updateAccountProfile({ firstName: 'Benjamín', lastName: 'Cruz' });
    await refreshPurchases();
    await flush();
    const lines = takeRequestLines();
    expect(lines).toEqual(['[api] PATCH /me 200 · balance 0u, sendable 0u', '[api] POST /purchases/refresh 200 · added 0u, balance 0u, sendable 0u']);
    expect(lines.join('\n')).not.toContain('Benjam');
  });

  it('AC17: hand-over, sign-out and delete account are one request each', async () => {
    const { signIn, signOut, deleteAccount } = await import('../auth');
    const { sendHandoverCode, confirmHandover } = await import('../handover');
    const { ANA_ID } = await import('../mock/mockState');
    await signIn('ben@example.com', 'reviewer123');
    takeRequestLines();

    await sendHandoverCode(ANA_ID);
    await confirmHandover({ ownerId: ANA_ID, code: '123456', saltBase64: 'AAAAAAAAAAAAAAAAAAAAAA==' });
    await signOut();
    await flush();
    expect(takeRequestLines()).toEqual(['[api] POST /device/handover/send-code 200', '[api] POST /device/handover/confirm 200', '[api] POST /auth/logout 200']);

    await signIn('ben@example.com', 'reviewer123');
    takeRequestLines();
    await deleteAccount();
    await flush();
    expect(takeRequestLines()).toEqual(['[api] DELETE /me 200']);
  });

  it('AC20: offline, a charge is one FAILED line and takes nothing; back online, the retry with the same key charges once', async () => {
    const { signIn } = await import('../auth');
    const { chargeExam } = await import('../points');
    const { setMockNetworkOffline } = await import('../mock/mockNetwork');
    const { OfflineError } = await import('../errors');
    await signIn('ana@example.com', 'reviewer123');
    takeRequestLines();

    setMockNetworkOffline(true);
    await expect(chargeExam({ idempotencyKey: 'key-offline', examName: 'Drill', itemCount: 30 })).rejects.toBeInstanceOf(OfflineError);
    await flush();
    const offlineLines = takeRequestLines();
    expect(offlineLines).toHaveLength(1);
    expect(offlineLines[0]).toMatch(/^\[api\] POST \/exams\/charge FAILED/);

    setMockNetworkOffline(false);
    const charged = await chargeExam({ idempotencyKey: 'key-offline', examName: 'Drill', itemCount: 30 });
    expect(charged).toMatchObject({ balanceUnits: 538, isReplay: false });
    const retried = await chargeExam({ idempotencyKey: 'key-offline', examName: 'Drill', itemCount: 30 });
    expect(retried).toMatchObject({ balanceUnits: 538, isReplay: true });
  });

  it('AC19: Earn stays hidden, so no flow above asks for /points/ads', async () => {
    const { signIn, fetchMe } = await import('../auth');
    const { listProducts, refreshPurchases } = await import('../purchases');
    await signIn('ana@example.com', 'reviewer123');
    await fetchMe();
    await listProducts();
    await refreshPurchases();
    await flush();
    const lines = takeRequestLines();
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.filter((line) => line.includes('/points/ads'))).toEqual([]);
  });

  it('a new account has the welcome 40 units, not sendable, so a charge spends them first and sendable stays 0', async () => {
    const { chargeExam } = await import('../points');
    const user = await registerConfirmed({ email: 'new@example.com', password: 'reviewer123', declaredAge: ADULT });
    expect(user).toMatchObject({ balanceUnits: 40, sendableUnits: 0 });
    const charged = await chargeExam({ idempotencyKey: 'key-new', examName: 'Drill', itemCount: 10 });
    expect(charged).toMatchObject({ balanceUnits: 30, sendableUnits: 0 });
  });
});

describe('offline and back online, in mock mode', () => {
  it('A2: offline, a /me read is one FAILED line and nothing else; the dev switch is the same path as a dropped connection', async () => {
    const { signIn, fetchMe } = await import('../auth');
    const { setMockNetworkOffline } = await import('../mock/mockNetwork');
    const { OfflineError } = await import('../errors');
    await signIn('ana@example.com', 'reviewer123');
    takeRequestLines();

    setMockNetworkOffline(true);
    await expect(fetchMe()).rejects.toBeInstanceOf(OfflineError);
    await flush();
    const lines = takeRequestLines();
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^\[api\] GET \/me FAILED/);
  });

  it('A3: the first answered request after an unreachable one fires reconnect once; a second answer fires nothing; a refusal counts as an answer', async () => {
    const { signIn, fetchMe } = await import('../auth');
    const { listProducts } = await import('../purchases');
    const { setMockNetworkOffline } = await import('../mock/mockNetwork');
    const { subscribeToReconnect } = await import('../connectivity');
    await signIn('ana@example.com', 'reviewer123');
    const reconnected = vi.fn();
    subscribeToReconnect(reconnected);

    // Online all along: nothing to come back from.
    await fetchMe();
    expect(reconnected).not.toHaveBeenCalled();

    setMockNetworkOffline(true);
    await expect(fetchMe()).rejects.toThrow();
    await expect(listProducts()).rejects.toThrow();
    expect(reconnected).not.toHaveBeenCalled();

    setMockNetworkOffline(false);
    await fetchMe();
    expect(reconnected).toHaveBeenCalledTimes(1);
    await fetchMe();
    await listProducts();
    expect(reconnected).toHaveBeenCalledTimes(1);

    // The server answering with a refusal still means it is there.
    setMockNetworkOffline(true);
    await expect(fetchMe()).rejects.toThrow();
    setMockNetworkOffline(false);
    const { previewTransfer } = await import('../pointTransfers');
    await expect(previewTransfer({ recipientPublicId: 'zzzzzzz', points: 5 })).rejects.toMatchObject({ code: 'recipient_not_found' });
    expect(reconnected).toHaveBeenCalledTimes(2);
  });
});
