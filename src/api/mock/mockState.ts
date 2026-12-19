import type { EducationLevel } from '../educationLevelTypes';
import { UNITS_PER_POINT } from '@/lib/pointUnits';
import { applyLedgerRule, type LedgerBucket } from './mockLedger';

/**
 * The dummy server's data, shaped like reviewer-api's tables so every answer
 * can be built the way its Resources build them. Points are integer units.
 */
/** A city as the PSGC list names it; province is null in Metro Manila. */
export type MockPlace = { code: string; city: string; province: string | null; region: string };

export type MockUser = {
  id: string;
  /** The User ID: 7 characters from A-Z, a-z, 0-9, permanent, matched exactly (capital and small letters differ). */
  publicId: string;
  email: string;
  password: string | null;
  firstName: string;
  lastName: string;
  balanceUnits: number;
  /** The part of the balance that may be sent: only bought points add to it (see mockLedger.ts). */
  sendableUnits: number;
  /** 32 random bytes, base64: what a hand-over backup key is derived from. */
  backupKey: string;
  hasGoogle: boolean;
  hasApple: boolean;
  /** False from sign-up until the emailed code is entered. Absent means confirmed: the seeded accounts, and any state saved before codes existed. */
  isEmailPending?: boolean;
  /** The city on the account; null until one is set. */
  place: MockPlace | null;
  /** The birth month and year given at sign-up; absent on an account made before ages were asked. Nothing else of the age is kept here. */
  birth?: { year: number; month: number };
  /** What the account is reviewing for; absent or null until the first pick. Only `POST /me/education-level` sets it. */
  educationLevel?: EducationLevel | null;
  /** What was typed under `other`; null for every other level. */
  educationLevelOther?: string | null;
};

export type MockTransaction = {
  id: number;
  userId: string;
  type: 'purchase' | 'exam_charge' | 'adjustment' | 'refund' | 'ad_reward' | 'ad_bonus' | 'welcome_bonus' | 'transfer_out' | 'transfer_in' | 'education_level_change';
  units: number;
  balanceAfterUnits: number;
  sendableAfterUnits: number;
  idempotencyKey: string | null;
  examName: string | null;
  itemCount: number | null;
  /** The other account of a transfer row (the name is read from it, so "a deleted account" shows when it is gone). */
  counterpartyId: string | null;
  createdAt: string;
};

/** One points transfer, kept by its idempotency key so a retry replays the first answer. */
export type MockTransfer = {
  transferId: string;
  senderId: string;
  idempotencyKey: string;
  /** The recipient's User ID as it was when sent: it stays when the account is deleted. */
  recipientPublicId: string;
  recipientName: string;
  points: number;
  units: number;
  /** What the sender had after it: the replay answers with these, not today's. */
  balanceUnits: number;
  sendableUnits: number;
  sentAt: string;
};

/** One request to preview or send, counted by the limiter whether or not it worked. */
export type MockTransferCheck = { userId: string; at: string };

/** A purchase the dummy store made, waiting for /purchases/refresh to point it (once). */
export type MockStorePurchase = {
  /** The fake store's own transaction id: what the server adds once per. */
  storeTransactionId: string;
  userId: string;
  storeProductId: string;
  purchasedAt: string;
  /** The ledger row that added it; null until /purchases/refresh has run. */
  creditedTransactionId: number | null;
};

/** A one-time ad token: the app asks for it before an ad, and the (dummy) ad network hands it back when the ad is watched. */
export type MockAdToken = {
  token: string;
  userId: string;
  issuedAt: string;
  expiresAt: string;
  /** Set when the token credited a point; a token is worth one ad, once. */
  consumedAt: string | null;
};

/** One Apple web sign-in the dummy server has started. */
export type MockAppleWebAttempt = { state: string; codeChallenge: string; /** Absent on a sign-in; `link` on one started from Your profile. */ purpose?: 'link' };

export type MockState = {
  /** Which seed this data was made from; saved data from another seed is dropped and the seed starts again. */
  version: number;
  users: MockUser[];
  transactions: MockTransaction[];
  storePurchases: MockStorePurchase[];
  /** token → user id. */
  tokens: Record<string, string>;
  adTokens: MockAdToken[];
  transfers: MockTransfer[];
  /** Every preview and send, for the per-minute and per-day caps (`points-transfer` in reviewer-api). */
  transferChecks: MockTransferCheck[];
  /** Android Apple sign-ins that were started and not finished: the state the link back must carry, and the challenge its verifier must match. */
  appleWebAttempts: MockAppleWebAttempt[];
  nextTransactionId: number;
  nextTokenNumber: number;
};

/** The code the dummy server accepts for a password reset and a hand-over. */
export const MOCK_CODE = '123456';

/** One pack as the server lists it: units are always points × 4. */
const pack = (id: number, points: number, pricePesos: number) => ({
  id,
  store_product_id: `reviewer_points_${points}`,
  points,
  units: points * UNITS_PER_POINT,
  price_centavos: pricePesos * 100,
});

/**
 * The point packs, the one place their points and prices live (the owner is
 * repricing them). Which pack is "Best value" is worked out from this list by
 * the app, never named here.
 */
export const MOCK_PRODUCTS = [pack(1, 50, 49), pack(2, 120, 99), pack(3, 200, 149), pack(4, 375, 249)];

/** What each level change after the first costs, in whole points: the server's `REVIEWER_LEVEL_CHANGE_POINTS`, sent in `GET /me` as `level_change_points`. */
export const MOCK_LEVEL_CHANGE_POINTS = 50;

/** What a new account is given when it is created: 10 points (40 units), as one `welcome_bonus` row that can be spent but not sent. */
export const MOCK_WELCOME_BONUS_UNITS = 40;

/** The server's ad bonus rule: `adsRequired` ads in any `windowHours` pay `bonusUnits`, once for those ads. */
export type MockAdBonusSettings = { enabled: boolean; adsRequired: number; bonusUnits: number; windowHours: number };

/** The server's ad settings (`config/points.php` `ads` in reviewer-api). */
export type MockAdSettings = { enabled: boolean; unitsPerAd: number; adsPerWindow: number; windowHours: number; bonus: MockAdBonusSettings };

/**
 * What the dummy server answers for the ad settings (Earn points, Ed 13 Dec 2026): 2 units (0.5 point) an ad, 10 ads in
 * any rolling 12 hours, and 20 units (5 points) for 100 ads in any rolling 120 hours.
 */
export const MOCK_AD_SETTINGS: MockAdSettings = {
  enabled: true,
  unitsPerAd: 2,
  adsPerWindow: 10,
  windowHours: 12,
  bonus: { enabled: true, adsRequired: 100, bonusUnits: 20, windowHours: 120 },
};

/** The server's send rules. In reviewer-api these are `app_settings` rows. */
export type MockSendSettings = { enabled: boolean; maxPointsPerSend: number; sendsPerDay: number; pointsPerDay: number; checksPerMinute: number; checksPerDay: number };

/** What the dummy server allows: 1,000 points a send, 5 sends and 1,000 points a Manila day, and 10 checks a minute and 60 a day (the `points-transfer` limiter). */
export const MOCK_SEND_SETTINGS: MockSendSettings = { enabled: true, maxPointsPerSend: 1_000, sendsPerDay: 5, pointsPerDay: 1_000, checksPerMinute: 10, checksPerDay: 60 };

const PUBLIC_ID_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

/** A random 7-character User ID that no account in `takenIds` has (compared exactly, so `aB3xK9q` and `AB3XK9Q` are different). */
export function createMockPublicId(takenIds: ReadonlySet<string>): string {
  for (;;) {
    const id = Array.from({ length: 7 }, () => PUBLIC_ID_ALPHABET[Math.floor(Math.random() * PUBLIC_ID_ALPHABET.length)]).join('');
    if (!takenIds.has(id)) return id;
  }
}

/** How long an ad token stays good after it is issued. */
export const MOCK_AD_TOKEN_LIFETIME_MS = 60 * 60 * 1000;

export const MOCK_APP_VERSIONS = [
  { platform: 'ios', min_supported_version: '1.0', latest_version: '1.0' },
  { platform: 'android', min_supported_version: '1.0', latest_version: '1.0' },
];

/** Bump when the seed changes: saved data from another version is dropped and the seed starts again. */
export const MOCK_STATE_VERSION = 7;

type SeedRow = { at: string; type: 'purchase' | 'exam_charge'; units: number; examName?: string };
const charge = (at: string, examName: string, itemCount: number): SeedRow => ({ at, type: 'exam_charge', units: -itemCount, examName });
const purchase = (at: string, points: number): SeedRow => ({ at, type: 'purchase', units: points * UNITS_PER_POINT });

/**
 * Ana's ledger, oldest first: two 150-point packs and nineteen exams named like
 * the dummy exams on the phone (src/db/dev), 21 rows so history has three pages.
 * It adds up to 568 units, the mockup's 142 points.
 */
const ANA_SEED_LEDGER: SeedRow[] = [
  purchase('2026-10-25T10:00:00+08:00', 150),
  charge('2026-10-26T19:10:00+08:00', 'Civil Service — Numerical drill', 30),
  charge('2026-10-27T20:05:00+08:00', 'Pharmacology quick check', 20),
  charge('2026-10-28T19:30:00+08:00', 'LET Gen Ed — English', 60),
  charge('2026-10-30T20:30:00+08:00', 'Civil Service — Numerical drill', 30),
  charge('2026-11-02T21:15:00+08:00', 'Pharmacology quick check', 20),
  charge('2026-11-04T18:00:00+08:00', 'LET Gen Ed — English', 60),
  charge('2026-11-06T19:20:00+08:00', 'Civil Service — Numerical drill', 30),
  purchase('2026-11-08T16:45:00+08:00', 150),
  charge('2026-11-10T20:05:00+08:00', 'Pharmacology quick check', 20),
  charge('2026-11-12T19:30:00+08:00', 'Civil Service — Numerical drill', 40),
  charge('2026-11-14T21:40:00+08:00', 'Civil Service — Numerical drill', 30),
  charge('2026-11-15T18:11:00+08:00', 'LET Gen Ed — English', 50),
  charge('2026-11-17T19:05:00+08:00', 'Pharmacology quick check', 20),
  charge('2026-11-19T17:32:00+08:00', 'Civil Service — Numerical drill', 30),
  charge('2026-11-20T19:02:00+08:00', 'LET Gen Ed — English', 60),
  charge('2026-11-21T08:30:00+08:00', 'Pharmacology quick check', 20),
  charge('2026-11-21T21:10:00+08:00', 'Civil Service — Numerical drill', 32),
  charge('2026-11-22T20:30:00+08:00', 'Civil Service — Numerical drill', 30),
  charge('2026-11-23T18:22:00+08:00', 'Pharmacology quick check', 20),
  charge('2026-11-23T20:06:00+08:00', 'Numerical drill #5', 30),
];

export const ANA_ID = '0b0f5d6e-1111-4222-8333-944455556666';
export const BEN_ID = '5c1e7a90-2222-4333-8444-a55566667777';

/** Ana's seed ledger as rows with ids from `firstId`, balances running from 0. */
export function buildAnaSeedTransactions(firstId: number): MockTransaction[] {
  let bucket: LedgerBucket = { balanceUnits: 0, sendableUnits: 0 };
  return ANA_SEED_LEDGER.map((row, index) => {
    bucket = applyLedgerRule(bucket, row.type, row.units);
    return {
      id: firstId + index,
      userId: ANA_ID,
      type: row.type,
      units: row.units,
      balanceAfterUnits: bucket.balanceUnits,
      sendableAfterUnits: bucket.sendableUnits,
      idempotencyKey: row.type === 'exam_charge' ? `seed-${index + 1}` : null,
      examName: row.examName ?? null,
      itemCount: row.type === 'exam_charge' ? -row.units : null,
      counterpartyId: null,
      createdAt: row.at,
    };
  });
}

/** Ana from the mockup (and Ben, who has nothing yet): 300 points bought, nineteen exams taken, 142 left (568 units). */
export function createSeedState(): MockState {
  const transactions = buildAnaSeedTransactions(1);
  const ana: MockUser = {
    id: ANA_ID,
    publicId: 'AnaR7x2',
    email: 'ana@example.com',
    password: 'reviewer123',
    firstName: 'Ana',
    lastName: 'Reyes',
    balanceUnits: transactions[transactions.length - 1].balanceAfterUnits,
    sendableUnits: transactions[transactions.length - 1].sendableAfterUnits,
    backupKey: 'BwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwc=',
    hasGoogle: false,
    hasApple: false,
    place: { code: '1381600000', city: 'Valenzuela City', province: null, region: 'National Capital Region (NCR)' },
  };
  // A second account to send to and receive from: no points of his own, so his Send form shows the empty state.
  const ben: MockUser = {
    id: BEN_ID,
    publicId: 'BenC4k9',
    email: 'ben@example.com',
    password: 'reviewer123',
    firstName: 'Ben',
    lastName: 'Cruz',
    balanceUnits: 0,
    sendableUnits: 0,
    backupKey: 'CAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAg=',
    hasGoogle: false,
    hasApple: false,
    place: null,
  };
  return { version: MOCK_STATE_VERSION, users: [ana, ben], transactions, storePurchases: [], tokens: {}, adTokens: [], transfers: [], transferChecks: [], appleWebAttempts: [], nextTransactionId: transactions.length + 1, nextTokenNumber: 1 };
}
