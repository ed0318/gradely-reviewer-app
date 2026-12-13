import { hkdf } from '@noble/hashes/hkdf.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { decodeBase64, encodeBase64 } from '@/lib/base64';
import { calculateExamCostUnits } from '@/lib/pointUnits';
import { issueMockAdToken, readMockAdStatus } from './mockAds';
import { appendLedgerRow } from './mockLedger';
import { checkMockPlace } from './mockPlace';
import { describeMockAccount, previewMockTransfer, sendMockTransfer } from './mockTransfers';
import { createMockPublicId, MOCK_APP_VERSIONS, MOCK_CODE, MOCK_PRODUCTS, MOCK_WELCOME_BONUS_UNITS, type MockAdSettings, type MockSendSettings, type MockState, type MockStorePurchase, type MockTransaction, type MockUser } from './mockState';

/**
 * A dummy reviewer-api, answering the same paths with the same envelopes,
 * fields, status codes and error codes (routes/api.php and app/Http/Resources),
 * so the app runs end to end with no server and switches to the real one by
 * turning EXPO_PUBLIC_API_MOCK off. Pure: state in, answer out.
 */
export type MockRequest = { method: string; path: string; query: URLSearchParams; body: Record<string, unknown> | null; token: string | null };
export type MockAnswer = { status: number; body: unknown; /** Response headers the real server sets (`Retry-After` on a 429). */ headers?: Record<string, string> };
export type MockContext = {
  state: MockState;
  createId: () => string;
  now: () => Date;
  /** The ad settings; the server's own defaults (`MOCK_AD_SETTINGS`) when absent. Tests set it to switch ads off. */
  adSettings?: MockAdSettings;
  /** The send rules; the server's own defaults (`MOCK_SEND_SETTINGS`) when absent. Tests set it to switch sending off. */
  sendSettings?: MockSendSettings;
};

const ok = (result: unknown, message = 'OK.', status = 200): MockAnswer => ({ status, body: { success: true, message, ...(result === undefined ? {} : { result }) } });
const list = (results: unknown[], message: string, pagination?: unknown): MockAnswer => ({ status: 200, body: { success: true, message, results, ...(pagination ? { pagination } : {}) } });
const refuse = (status: number, code: string, message: string, errors?: Record<string, string[]>): MockAnswer => ({
  status,
  body: { success: false, code, message, ...(errors ? { errors } : {}) },
});
const invalid = (errors: Record<string, string[]>) => refuse(422, 'validation_failed', Object.values(errors)[0][0], errors);

const toUserPayload = (user: MockUser) => ({
  id: user.id,
  public_id: user.publicId,
  email: user.email,
  first_name: user.firstName,
  last_name: user.lastName,
  is_email_verified: true,
  has_password: user.password !== null,
  has_google: user.hasGoogle,
  has_apple: user.hasApple,
  balance_units: user.balanceUnits,
  sendable_units: user.sendableUnits,
  place: user.place,
});

/** The other account's name for a transfer row; "a deleted account" once it is gone. Null on any other row. */
function findCounterpartyName(state: MockState, row: MockTransaction): string | null {
  if (row.counterpartyId === null) return null;
  const other = state.users.find((user) => user.id === row.counterpartyId);
  return other ? describeMockAccount(other) : 'a deleted account';
}

const toTransactionPayload = (state: MockState, row: MockTransaction) => ({
  id: row.id,
  type: row.type,
  units: row.units,
  balance_after_units: row.balanceAfterUnits,
  sendable_after_units: row.sendableAfterUnits,
  counterparty_name: findCounterpartyName(state, row),
  exam_name: row.examName,
  item_count: row.itemCount,
  created_at: row.createdAt,
});

/** 43 URL-safe characters: the form of the server's states and handoffs, and of a code challenge. */
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const toBase64Url = (bytes: Uint8Array) => encodeBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const newMockToken = (context: MockContext) => toBase64Url(sha256(new TextEncoder().encode(context.createId())));

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
const isEmail = (value: string) => /.+@.+\..+/.test(value);

function startSession(context: MockContext, user: MockUser, message: string, status = 200): MockAnswer {
  const token = `mock-token-${context.state.nextTokenNumber++}`;
  context.state.tokens[token] = user.id;
  return ok({ token, token_type: 'bearer', expires_in: 3600, user: toUserPayload(user) }, message, status);
}

function createUser(context: MockContext, email: string, password: string | null, firstName = '', lastName = ''): MockUser {
  const keyBytes = Uint8Array.from({ length: 32 }, () => Math.floor(Math.random() * 256));
  const publicId = createMockPublicId(new Set(context.state.users.map((existing) => existing.publicId)));
  const user: MockUser = { id: context.createId(), publicId, email, password, firstName, lastName, balanceUnits: 0, sendableUnits: 0, backupKey: encodeBase64(keyBytes), hasGoogle: false, hasApple: false, place: null };
  context.state.users.push(user);
  appendLedgerRow(context, user, { type: 'welcome_bonus', units: MOCK_WELCOME_BONUS_UNITS });
  return user;
}

export function handleMockRequest(context: MockContext, request: MockRequest): MockAnswer {
  const { state } = context;
  const route = `${request.method} ${request.path}`;
  const body = request.body ?? {};
  const signedIn = request.token ? state.users.find((user) => user.id === state.tokens[request.token ?? '']) ?? null : null;

  switch (route) {
    case 'GET /health':
      return ok({ status: 'ok', database: 'up', time: context.now().toISOString() }, 'Service is reachable.');
    case 'GET /products':
      return list(MOCK_PRODUCTS, 'Point packs.');
    case 'GET /app/version':
      return list(MOCK_APP_VERSIONS, 'App versions.');

    case 'POST /auth/register': {
      const email = text(body.email).toLowerCase();
      const password = typeof body.password === 'string' ? body.password : '';
      const errors: Record<string, string[]> = {};
      if (!isEmail(email)) errors.email = ['The email field must be a valid email address.'];
      if (password.length < 8 || password.length > 72) errors.password = ['The password field must be between 8 and 72 characters.'];
      // The "I'm 16 or older" box: required to make an account (the real server stores only when it was confirmed).
      if (body.age_confirmed !== true) errors.age_confirmed = ['You must confirm that you are 16 or older.'];
      if (Object.keys(errors).length > 0) return invalid(errors);
      if (state.users.some((user) => user.email === email)) return refuse(409, 'email_taken', 'An account already uses that email. Sign in instead.');
      return startSession(context, createUser(context, email, password, text(body.first_name), text(body.last_name)), 'Account created.', 201);
    }
    case 'POST /auth/login': {
      const user = state.users.find((candidate) => candidate.email === text(body.email).toLowerCase());
      if (!user || user.password === null || user.password !== body.password) return refuse(401, 'invalid_credentials', 'That email or password is not right.');
      return startSession(context, user, 'Signed in.');
    }
    case 'POST /auth/social/google':
    case 'POST /auth/social/apple': {
      if (!text(body.id_token)) return invalid({ id_token: ['The id token field is required.'] });
      const isApple = request.path.endsWith('apple');
      const email = isApple ? 'apple.student@example.com' : 'google.student@example.com';
      const existing = state.users.find((candidate) => candidate.email === email);
      // A first sign-in makes an account, which needs the age confirmation; nothing is created without it.
      if (!existing && body.age_confirmed !== true) return refuse(422, 'age_confirmation_required', 'Confirm you are 16 or older to finish making your account.');
      const user = existing ?? createUser(context, email, null, isApple ? text(body.first_name) : 'Gabby', isApple ? text(body.last_name) : 'Santos');
      if (isApple) user.hasApple = true;
      else user.hasGoogle = true;
      return startSession(context, user, 'Signed in.');
    }
    case 'POST /auth/social/apple/web': {
      // Android's Apple sign-in, first call. Real Apple would be on the other end of authorize_url.
      const codeChallenge = text(body.code_challenge);
      if (!TOKEN.test(codeChallenge) || body.code_challenge_method !== 'S256') return invalid({ code_challenge: ['The code challenge field is invalid.'] });
      const attemptState = newMockToken(context);
      state.appleWebAttempts.push({ state: attemptState, codeChallenge });
      return ok({ authorize_url: `https://appleid.apple.com/auth/authorize?client_id=ph.gradely.reviewer.signin&state=${attemptState}`, state: attemptState }, 'Apple sign-in started.');
    }
    case 'POST /auth/social/apple/web/complete': {
      // The last call: the one-time handoff from the link back, with the verifier that matches the challenge.
      const attempt = state.appleWebAttempts.find((candidate) => candidate.state === body.state);
      if (!attempt) return refuse(422, 'apple_sign_in_expired', 'That Apple sign-in took too long. Try again.');
      const verifier = text(body.code_verifier);
      const challenge = toBase64Url(sha256(Uint8Array.from(verifier, (character) => character.charCodeAt(0) & 0x7f)));
      if (!TOKEN.test(text(body.handoff)) || challenge !== attempt.codeChallenge) {
        state.appleWebAttempts = state.appleWebAttempts.filter((candidate) => candidate !== attempt);
        return refuse(422, 'social_sign_in_failed', 'That sign-in did not go through.');
      }
      const email = 'apple.student@example.com';
      const existing = state.users.find((candidate) => candidate.email === email);
      // As on the real server, a first sign-in without the confirmation leaves the handoff unspent, so it can be sent again with it.
      if (!existing && body.age_confirmed !== true) return refuse(422, 'age_confirmation_required', 'Confirm you are 16 or older to finish making your account.');
      state.appleWebAttempts = state.appleWebAttempts.filter((candidate) => candidate !== attempt);
      const user = existing ?? createUser(context, email, null, '', '');
      user.hasApple = true;
      return startSession(context, user, 'Signed in.');
    }
    case 'POST /auth/refresh': {
      if (!signedIn || !request.token) return refuse(401, 'unauthenticated', 'Please sign in again.');
      delete state.tokens[request.token];
      const token = `mock-token-${state.nextTokenNumber++}`;
      state.tokens[token] = signedIn.id;
      return ok({ token, token_type: 'bearer', expires_in: 3600 }, 'Token refreshed.');
    }
    case 'POST /auth/password/forgot':
      if (!isEmail(text(body.email))) return invalid({ email: ['The email field must be a valid email address.'] });
      return ok(undefined, 'If an account uses that email, a code is on its way.');
    case 'POST /auth/password/reset': {
      const user = state.users.find((candidate) => candidate.email === text(body.email).toLowerCase());
      if (body.code !== MOCK_CODE || !user) return refuse(422, 'invalid_code', 'That code is not right.');
      const password = typeof body.password === 'string' ? body.password : '';
      if (password.length < 8 || password.length > 72) return invalid({ password: ['The password field must be between 8 and 72 characters.'] });
      user.password = password;
      return ok(undefined, 'Password changed. Sign in with your new password.');
    }
  }

  // Everything below needs a signed-in account.
  if (!signedIn || !request.token) return refuse(401, 'unauthenticated', 'Please sign in again.');

  switch (route) {
    case 'POST /auth/logout':
      delete state.tokens[request.token];
      return ok(undefined, 'Signed out.');
    case 'GET /me':
      return ok(toUserPayload(signedIn));
    case 'POST /feedback': {
      // The real server's rules, in short: a kind, and a message of 3 to 2000 characters once trimmed.
      const errors: Record<string, string[]> = {};
      if (!['idea', 'problem', 'question'].includes(text(body.kind))) errors.kind = ['Choose whether this is an idea, a problem or a question.'];
      if (text(body.message).length < 3) errors.message = ['Write a few words first.'];
      if (text(body.message).length > 2000) errors.message = ['That is longer than 2000 characters. Shorten it a little.'];
      if (Object.keys(errors).length > 0) return invalid(errors);
      return ok({ reference: `RF-${context.createId().replace(/-/g, '').slice(0, 8).toUpperCase()}` }, 'Thank you. Your message was sent.');
    }
    case 'GET /account/backup-key':
      // The same secret the hand-over derives its file key from. Kept in the saved mock state, so it survives a restart.
      return ok({ account_id: signedIn.id, backup_key: signedIn.backupKey }, 'Backup key.');
    case 'PATCH /me': {
      const firstName = text(body.first_name);
      const lastName = text(body.last_name);
      const errors: Record<string, string[]> = {};
      if (!firstName) errors.first_name = ['The first name field is required.'];
      if (!lastName) errors.last_name = ['The last name field is required.'];
      // `place` is optional but never null or empty: absent leaves the city alone, and the city cannot be cleared.
      const placeCheck = 'place' in body ? checkMockPlace(body.place) : null;
      if (placeCheck?.errors) Object.assign(errors, placeCheck.errors);
      if (Object.keys(errors).length > 0) return invalid(errors);
      signedIn.firstName = firstName;
      signedIn.lastName = lastName;
      if (placeCheck?.place) signedIn.place = placeCheck.place;
      return ok(toUserPayload(signedIn), 'Name updated.');
    }
    case 'DELETE /me':
      state.users = state.users.filter((user) => user.id !== signedIn.id);
      state.transactions = state.transactions.filter((row) => row.userId !== signedIn.id);
      state.storePurchases = state.storePurchases.filter((purchase) => purchase.userId !== signedIn.id);
      state.transfers = state.transfers.filter((transfer) => transfer.senderId !== signedIn.id);
      state.transferChecks = state.transferChecks.filter((check) => check.userId !== signedIn.id);
      for (const [token, userId] of Object.entries(state.tokens)) if (userId === signedIn.id) delete state.tokens[token];
      return ok(undefined, 'Your account has been deleted.');
    case 'GET /points/transactions':
      return listTransactions(state, signedIn, request.query);
    case 'GET /points/ads/status':
      return readMockAdStatus(context, signedIn, request.query.get('platform'));
    case 'POST /points/ads/tokens':
      return issueMockAdToken(context, signedIn, body);
    case 'POST /points/transfers/preview':
      return previewMockTransfer(context, signedIn, body);
    case 'POST /points/transfers':
      return sendMockTransfer(context, signedIn, body);
    case 'POST /exams/charge':
      return chargeExam(context, signedIn, body);
    case 'POST /purchases/refresh':
      return ok(applyStorePurchases(context, signedIn), 'Purchases checked.');
    case 'POST /device/handover/send-code': {
      const owner = state.users.find((user) => user.id === body.owner_id);
      if (!owner) return ok({ owner_gone: true, sent_to: null }, 'A code was sent to the owner.');
      const [name, domain] = owner.email.split('@');
      return ok({ owner_gone: false, sent_to: `${name[0]}•••${name.slice(-1)}@${domain}` }, 'A code was sent to the owner.');
    }
    case 'POST /device/handover/confirm': {
      const owner = state.users.find((user) => user.id === body.owner_id);
      if (!owner) return ok({ owner_gone: true, account_id: null, file_key: null }, 'Hand-over confirmed.');
      if (body.code !== MOCK_CODE) return refuse(422, 'invalid_code', 'That code is not right.');
      const info = new TextEncoder().encode(`gradely-reviewer-backup.v1:${owner.id}`);
      const fileKey = hkdf(sha256, decodeBase64(owner.backupKey), decodeBase64(String(body.salt)), info, 32);
      return ok({ owner_gone: false, account_id: owner.id, file_key: encodeBase64(fileKey) }, 'Hand-over confirmed.');
    }
  }
  return refuse(404, 'not_found', 'That page does not exist.');
}

function listTransactions(state: MockState, user: MockUser, query: URLSearchParams): MockAnswer {
  const perPage = Math.min(50, Math.max(1, Number(query.get('per_page') ?? 10)));
  const page = Math.max(1, Number(query.get('page') ?? 1));
  const search = (query.get('search') ?? '').toLowerCase();
  const rows = state.transactions
    .filter((row) => row.userId === user.id && (!search || [row.examName, findCounterpartyName(state, row)].some((name) => (name ?? '').toLowerCase().includes(search))))
    .sort((left, right) => (query.get('sort') === 'oldest' ? left.id - right.id : right.id - left.id));
  const from = (page - 1) * perPage;
  const pageRows = rows.slice(from, from + perPage);
  return list(pageRows.map((row) => toTransactionPayload(state, row)), 'Points history.', {
    total: rows.length,
    per_page: perPage,
    current_page: page,
    last_page: Math.max(1, Math.ceil(rows.length / perPage)),
    from: pageRows.length ? from + 1 : null,
    to: pageRows.length ? from + pageRows.length : null,
  });
}

function chargeExam(context: MockContext, user: MockUser, body: Record<string, unknown>): MockAnswer {
  const key = text(body.idempotency_key);
  const examName = text(body.exam_name);
  const itemCount = Number(body.item_count);
  const errors: Record<string, string[]> = {};
  if (!key) errors.idempotency_key = ['The idempotency key field is required.'];
  if (!examName) errors.exam_name = ['The exam name field is required.'];
  if (!Number.isInteger(itemCount) || itemCount < 1 || itemCount > 100) errors.item_count = ['The item count field must be between 1 and 100.'];
  if (Object.keys(errors).length > 0) return invalid(errors);

  const toCharge = (row: MockTransaction, isReplay: boolean) => ({
    charge_id: row.id,
    idempotency_key: row.idempotencyKey,
    exam_name: row.examName,
    item_count: row.itemCount,
    units_charged: -row.units,
    balance_units: user.balanceUnits,
    sendable_units: user.sendableUnits,
    is_replay: isReplay,
    charged_at: row.createdAt,
  });

  // A key seen before is the same charge, whatever the body now says: the original count and name come back (no 409).
  const earlier = context.state.transactions.find((row) => row.userId === user.id && row.idempotencyKey === key);
  if (earlier) return ok(toCharge(earlier, true), 'Exam charged.');
  // The app's own price, which reviewer-api's PointUnits matches.
  const units = calculateExamCostUnits(itemCount);
  if (user.balanceUnits < units) return refuse(402, 'insufficient_points', 'You do not have enough points for this exam.');
  const row = appendLedgerRow(context, user, { type: 'exam_charge', units: -units, idempotencyKey: key, examName, itemCount });
  return ok(toCharge(row, false), 'Exam charged.', 201);
}

/**
 * What the dummy store does when someone "buys": the store has taken the
 * payment, and the purchase waits for /purchases/refresh (the real server asks
 * RevenueCat). The same store transaction id twice is one purchase.
 */
export function recordMockStorePurchase(context: MockContext, userId: string, storeProductId: string, storeTransactionId: string): MockStorePurchase | null {
  if (!MOCK_PRODUCTS.some((product) => product.store_product_id === storeProductId)) return null;
  const earlier = context.state.storePurchases.find((purchase) => purchase.storeTransactionId === storeTransactionId);
  if (earlier) return earlier;
  const purchase: MockStorePurchase = { storeTransactionId, userId, storeProductId, purchasedAt: context.now().toISOString(), creditedTransactionId: null };
  context.state.storePurchases.push(purchase);
  return purchase;
}

/**
 * Points every store purchase the account has not been added for, once per
 * store transaction id, with the units from the product list and never from
 * the client, as reviewer-api's refresh does. A second call finds nothing new.
 */
function applyStorePurchases(context: MockContext, user: MockUser): { credited_units: number; credited_purchase_count: number; balance_units: number; sendable_units: number } {
  let addedUnits = 0;
  let addedCount = 0;
  for (const purchase of context.state.storePurchases) {
    if (purchase.userId !== user.id || purchase.creditedTransactionId !== null) continue;
    const product = MOCK_PRODUCTS.find((candidate) => candidate.store_product_id === purchase.storeProductId);
    if (!product) continue;
    const row = appendLedgerRow(context, user, { type: 'purchase', units: product.units, idempotencyKey: `store:${purchase.storeTransactionId}` });
    purchase.creditedTransactionId = row.id;
    addedUnits += product.units;
    addedCount += 1;
  }
  return { credited_units: addedUnits, credited_purchase_count: addedCount, balance_units: user.balanceUnits, sendable_units: user.sendableUnits };
}
