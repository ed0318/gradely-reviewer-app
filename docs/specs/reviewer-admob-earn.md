# Reviewer: real AdMob rewarded ads (Earn points)

Status: **DRAFT for Ed's approval (13 Dec 2026). Audience 16+ and UMP decided by Ed 13 Dec.** Owner: tech-lead.
Repos: `gradely-reviewer-api` (Laravel 12), `gradely-reviewer-app` (Expo SDK 57), `gradely-landing` (a check only).
Clients: mobile only (iOS and Android). Earning needs the internet; nothing about it is stored offline beyond the existing `ad_explainer_accepted_at`.

Read for this spec:
- app: `src/features/points/ads/*` (`getAdsGateway.ts` seam, `adsGateway.ts`, `rewardedAdFlow.ts`, `dummyAdsGateway.ts`), `earnPointsSwitch.ts`, `earnView.ts`, `hooks/useAdStatus.ts`, `hooks/useEarnPoints.ts`, `hooks/useRewardedAd.ts`, `components/EarnStatusCard.tsx`, `app/points/earn.tsx`, `src/api/pointAds.ts`, `src/api/mock/mockAds.ts`, `app.config.js`, `app.json`, `eas.json`, `.env.example`;
- api: `routes/api.php`, `config/points.php`, `PointLedgerService`, `WelcomeBonusService`, `PointTransactionType`, `ApiErrorCode`, the `point_transactions` migrations;
- specs: `gradely-system/docs/specs/reviewer-points-themes.md` (Phase 1 contract, D3 "ad points never sendable"), `reward-credits.md` and `reward-credits-compliance.md` (gradely-app's shipped AdMob design);
- gradely-api: `AdMobSignatureVerifier`, `AdMobSsvRequest`, `AdMobSsvController`, `AdMobCreditOutcome`, `config/rewards.php`;
- gradely-app main: `src/features/rewards/{adsSdk,adRequestOptions,adUnitId,reportAd}.ts`.

Port these patterns. Do not redesign them.

---

## Goal

**Who and why.** Students and reviewees who can't or won't buy points can earn them by watching a rewarded ad, so money is never what stops anyone reviewing.

**Observable outcome.** On a production build, with a real Reviewer ad unit:
- a finished ad adds exactly the configured points within about 8 s, and only after AdMob's signed server-side verification (SSV) callback reaches reviewer-api;
- the Earn screen shows ads left, the next-slot time and bonus progress;
- an 11th ad inside 12 hours is refused;
- reaching the bonus target pays the bonus once;
- none of these points can ever be sent.

**How a failure is noticed.**
- reviewer-api logs one structured `ad_reward` line per verified callback, with its outcome.
- A refused callback (403) is logged as a warning.
- An outcome mix with zero `credited` over 24 h while tokens are being issued means SSV is broken. Ed checks this with `php artisan points:ads-report` (T3).

## Ed's rules (13 Dec, fixed)

1. At most **10 ads per 12 hours** per user.
2. **A bonus** when a user watches **100 ads within 5 days**.
3. **Points per ad and the bonus amount** are set by finance in `docs/specs/reviewer-ad-points-economics.md` (written in parallel). This spec only names the config keys. No amount is written into code.
4. **Ad points are never sendable.** The server decides everything. Times come from the server clock and are shown in Asia/Manila. Credits are idempotent.
5. Reviewer has its **own** AdMob apps and units (below). gradely-app's are never used.
6. Ed builds **production only** (no development builds).

## AdMob facts (console done 13 Dec)

| | Android | iOS |
| :- | :- | :- |
| App ID | `ca-app-pub-7865145800181709~1426225636` | `ca-app-pub-7865145800181709~8114263776` |
| Rewarded unit "Reviewer Earn points rewarded" | `ca-app-pub-7865145800181709/3226392468` | `ca-app-pub-7865145800181709/1520935263` |
| `ad_unit` in the SSV callback (number after the slash) | `3226392468` | `1520935263` |

- Reward in the console is `1 points`. This is only a placeholder: the server ignores `reward_amount` and pays from config.
- Both apps are **not yet linked to a store listing**, so AdMob serves a limited number of ads until they are linked and reviewed.
- Account-wide blocking is set. Blocked: gambling and betting, social casino, dating, references to sex, sexual health, alcohol, politics and sensationalism.
- **Max ad content rating: T (Ed's choice).** AdMob estimates this costs **18–41% of revenue**. finance-specialist must use that in the economics doc's eCPM and income figures.
- Same publisher as Gradely (`pub-7865145800181709`). `https://gradely.ph/app-ads.txt` already has `google.com, pub-7865145800181709, DIRECT, f08c47fec0942fa0`, so no new line is needed. The Reviewer store listings' developer website must be `https://gradely.ph` (or a path under it) for AdMob to find the file.
- **Still to do:** the SSV callback URL on both units, set once T3 is deployed (console steps, below).

---

## Decisions (defaults taken; Ed can overturn any under Open questions)

**D1. Points are granted only by the SSV callback.**
- The app never credits a point and never sends an amount.
- `onEarnedReward` on the phone only starts the wait for the server.
- This is a straight port of gradely-api's verifier.

**D2. The 12-hour cap is rolling, not fixed halves of the day.**
- An ad counts while it is less than 12 hours old: the window is `(now − 12h, now]`, on the server clock.
- Ed said "per 12 hours". Fixed 00:00/12:00 Manila rounds (Phase 1's mock) would allow 20 ads in a few minutes around noon.
- "Next slot" = the oldest counted ad's time + 12 h.
- This replaces the Phase 1 "round" model and `next_reset_at` (see the API contract).

**D3. The bonus is a per-user 5-day run.**
- A user's first credited ad, when no run is open, starts a run lasting `bonus_period_hours` (120).
- Each credited ad in the run counts.
- At `bonus_ads_required` (100) the bonus is paid at once and the run closes. The next ad starts a new run.
- A run that ends short simply expires.
- The target and bonus amount are copied onto the run when it starts, so a config change never moves a user's goal mid-run.
- Why this shape: users can read it ("37 of 100 · ends Thu 3:15 PM"), and it pays at most once per 100 ads.
- **Finding:** with 10 per rolling 12 h, 100 in 120 h is the theoretical maximum. It needs 10 ads in each of 10 consecutive 12-hour slots, with none missed. See Open question 2.

**D4. Ad and bonus points behave like welcome points.**
- They raise `balance_units` only.
- `sendable_after = min(sendable_before, balance_after)`, so they never add to `sendable_units`. This is the existing ledger rule (Phase 1 D3).
- New ledger types: `ad_reward` and `ad_bonus`.

**D5. Config follows reviewer-api's own pattern.**
- Values live in `config/points.php`, read from env, like `welcome_bonus_units` and `transfers`.
- No settings table and no admin UI. A change is a `.env` edit plus `php artisan config:cache`.

**D6. Platform comes from the app.**
- Ads can be on for one store and off for the other.
- The app sends `platform` (`ios|android`) on the status read and on token issue.
- A token remembers its platform.

**D7. The cap is checked twice.**
- At token issue, for a fast refusal.
- Again at credit, under the user's row lock. This check is the one that counts.
- If two tokens race past a full window (two phones, or a callback later than 60 s), the late callback is consumed with outcome `window_cap` and 0 units. It is logged and is rare. This is gradely-app's rule.

**D8. A callback is credited even after ads are switched off.**
- If the token was issued while ads were on, a callback that arrives after the switch-off still credits: the user already watched.
- The switch stops new tokens only.

**D9. Ad requests stay narrow (Ed, 13 Dec: the audience is 16 and up).**
- Ad requests are **non-personalized** and carry only the server's token (`adRequestOptions.ts` allowlist).
- `RequestConfiguration` (set once, before the SDK starts):
  - `maxAdContentRating: T` (matches the console);
  - `tagForChildDirectedTreatment: false`;
  - `tagForUnderAgeOfConsent: false`;
  - `publisherPrivacyPersonalizationState: 'disabled'`.
- **Why the two tags are false:**
  - The app is not directed at children (the Play target audience is 16–17 and 18+, outside the Families policy), so child-directed treatment does not apply.
  - 16 is at or above every EEA/UK age of digital consent (13–16), so no user in the target audience is under the age of consent. `tagForUnderAgeOfConsent: true` is meant for requests from users below that age. Setting it for everyone would mislabel the audience and needlessly limit ads.
  - If the ad-safety question is ever revisited, NPA plus rating T plus the blocked categories already keep ads conservative.
  - These tags are set explicitly to `false`, never left unset, so the behaviour is stated in code and tested.
- `AD_ID` and `ACCESS_ADSERVICES_*` stay blocked (already in `app.json`).
- No ATT prompt.
- Store age settings and form answers are in `gradely-system/reviewer-store-age-and-ads-forms.md` (legal-compliance, in parallel). This spec does not repeat them.

**D10. Ship UMP consent (Ed, 13 Dec: EEA and UK users are possible).**
- Use `AdsConsent` from the same package (no new dependency).
- **When:** on the first Watch tap of each app session, after the explainer is accepted and a token is issued, and **before** the SDK starts. This keeps the privacy order: nothing goes to Google before the user asks for an ad.
- **How:** call `AdsConsent.gatherConsent()`, which shows Google's form only where it is required.
- **Then:**
  - Request an ad only if `AdsConsent.getConsentInfo()` reports `canRequestAds: true`.
  - Otherwise the flow ends in a new `consentNeeded` note ("Ads need your OK first", copywriter) with no ad and no point. The token simply expires.
- A consent error outside the EEA/UK (no form needed) does not block ads. Inside, `canRequestAds` decides.
- **Settings change:** add a **"Ad privacy choices"** row that opens `AdsConsent.showPrivacyOptionsForm()`. It shows only when `privacyOptionsRequirementStatus === REQUIRED`.
- **Ed's part:** the EU and UK messages are published in AdMob → Privacy & messaging (console steps).
- The one-time explainer stays the PH DPA transparency notice.

**D11. One new dependency: `react-native-google-mobile-ads`.**
- Why: it is the AdMob SDK this feature needs.
- Use the version gradely-app uses on SDK 57 (`~17.5.0`), checked against the Expo SDK 57 docs.
- It is native, so **an OTA cannot add it**. Only a store build carries it.

**D12. "Report this ad" is a `mailto:` link.**
- Apple 2.5.18 needs a way to report an ad. Reviewer has no feedback screen.
- After an ad, a text button opens `mailto:support@gradely.ph` with the subject and the date and time filled in. Nothing is read from the SDK.

**D13. No phone database change.**
- No `src/db` change and no new SQLite migration. `ad_explainer_accepted_at` already exists.
- The 3 new reviewer-api tables need Ed's OK (Open question 7).

**D14. Spec location.**
- This file sits in `gradely-reviewer-app/docs/specs/`, as Ed asked. Every other Reviewer spec is in `gradely-system/docs/specs/`.
- Move it there if Ed prefers one place.

---

## Scope

**In**
- reviewer-api:
  - ad tokens, the SSV callback with signature check and `transaction_id` idempotency;
  - the rolling cap and bonus runs, enforced on the server;
  - the status endpoint;
  - `ad_reward` / `ad_bonus` ledger rows and history;
  - a nightly prune;
  - a local-only test-credit command;
  - an `ads-report` command.
- gradely-reviewer-app:
  - the real AdMob gateway behind the existing seam;
  - unit IDs from EAS env;
  - the request allowlist;
  - the rolling-slot and bonus UI on Earn and the hub row;
  - a re-read at the next slot;
  - "Report this ad";
  - UMP consent before the first ad and the "Ad privacy choices" Settings row;
  - release guards in `app.config.js`;
  - the iOS privacy manifest, SKAdNetwork items and the AdMob app IDs;
  - mock server parity.
- Copy, privacy and terms text, Play Data safety, the App Store privacy label, review notes and the `app-ads.txt` check.

**Out (later, one line each)**
- Admin or console screens for ad stats (artisan report only for now).
- Mediation networks.
- Personalized ads or ATT.
- Interstitial or banner ads.
- Push notifications for a bonus.
- Ad points expiring.
- Compacting ad rows in history.
- Revisiting amounts after 30 days of fill and eCPM data (finance).

---

## Server config (`config/points.php` → `ads`; all amounts referenced, never hardcoded)

| key | env | type | default in code | value source |
| :- | :- | :- | :- | :- |
| `ads.enabled_android` | `POINTS_ADS_ENABLED_ANDROID` | bool | `false` | Ed at launch |
| `ads.enabled_ios` | `POINTS_ADS_ENABLED_IOS` | bool | `false` | Ed at launch |
| `ads.units_per_ad` | `POINTS_ADS_UNITS_PER_AD` | int ≥ 0 | `0` | **economics doc** |
| `ads.ads_per_window` | `POINTS_ADS_PER_WINDOW` | int ≥ 1 | `10` | Ed's rule |
| `ads.window_hours` | `POINTS_ADS_WINDOW_HOURS` | int ≥ 1 | `12` | Ed's rule |
| `ads.bonus_enabled` | `POINTS_ADS_BONUS_ENABLED` | bool | `false` | Ed, after legal T1 |
| `ads.bonus_ads_required` | `POINTS_ADS_BONUS_ADS_REQUIRED` | int ≥ 1 | `100` | Ed's rule / economics doc |
| `ads.bonus_period_hours` | `POINTS_ADS_BONUS_PERIOD_HOURS` | int ≥ 1 | `120` | Ed's rule / economics doc |
| `ads.bonus_units` | `POINTS_ADS_BONUS_UNITS` | int ≥ 0 | `0` | **economics doc** |
| `ads.token_ttl_minutes` | — | int | `60` | fixed |
| `ads.retention_days` | — | int | `90` | fixed (tokens and `ad_rewards` rows older than this are pruned) |
| `ads.admob_ad_units` | `ADMOB_REWARDED_AD_UNITS` | list | empty | `3226392468,1520935263` (full IDs accepted; reduced to the number after `/`) |
| `ads.admob_keys_url` | `ADMOB_SSV_KEYS_URL` | url | `https://www.gstatic.com/admob/reward/verifier-keys.json` | fixed |
| `ads.admob_keys_cache_hours` | — | int | `12` | fixed |
| `ads.allow_test_credit` | `POINTS_ADS_ALLOW_TEST_CREDIT` | bool | `false` | local only; never on a server |

- **The safe default is "off".** `units_per_ad = 0` and `enabled_* = false`.
- `GET /points/ads/status` answers `enabled: false` unless the platform is on **and** `units_per_ad > 0` **and** the allowlist is not empty.
- Tests set every value they rely on explicitly.

---

## Acceptance criteria

### Earning (server is the only source)
- [ ] **AC1. A finished ad pays.**
  - Given ads are on for Android, `units_per_ad = U`, and a user has 3 credited ads in the last 12 h.
  - When they finish an ad and AdMob's signed callback arrives with their token.
  - Then the server writes one `ad_reward` row of +U, `sendable_units` is unchanged, and the app shows "+U" within 8 s.
- [ ] **AC2. Nothing pays without SSV.** A closed-early ad, a `noFill`, an app-side "earned" event with no callback, or any request from the app gives no points. No endpoint accepts an amount.
- [ ] **AC3. Duplicate callback.** The same `transaction_id` sent twice (AdMob retries) credits once. Both calls answer 200.
- [ ] **AC4. Token reuse.** A second callback with a used token and a new `transaction_id` credits nothing, answers 200 and is logged `used_token`.
- [ ] **AC5. Expired or unknown token.** A token older than 60 min, or one never issued (including after the account was deleted), credits nothing, answers 200 and is logged.
- [ ] **AC6. Bad or forged callback.**
  - A bad signature, an unknown `key_id` after one refetch, unsigned parameters after `&signature=`, or a repeated key answers 403 and credits nothing.
  - Missing parameters answer 400.
- [ ] **AC7. Not our ad unit.** AdMob's "Verify callback URL" test (signed, foreign `ad_unit`) answers 200 and credits nothing.

### Cap (rolling 12 h)
- [ ] **AC8. Token refused at the cap.**
  - Given 10 credited ads with created_at in `(now − 12h, now]`.
  - Then `POST /points/ads/tokens` answers 429 `window_cap`, and the status reads `ads_left 0`, `can_watch false`, `reason "window_cap"`.
- [ ] **AC9. Cap at credit.** Given 10 credited ads and a token issued earlier, when its callback arrives, then the token is consumed with 0 units, an `ad_rewards` row has outcome `window_cap`, and the answer is 200.
- [ ] **AC10. Slot frees exactly.**
  - Given ads credited 14 Dec 08:00:00 and 08:02:00 Manila (00:00Z and 00:02Z) plus 8 more by 08:20.
  - Then `next_slot_at` = `2026-12-14T12:00:00Z` (20:00 Manila).
  - At 20:00:00 Manila `ads_left` = 1 and `next_slot_at` = `12:02:00Z`.
- [ ] **AC11. Server clock only.** A phone with a wrong clock or time zone sees the same `ads_left`. Times show in Asia/Manila ("8:00 PM").

### Bonus (when `bonus_enabled`)
- [ ] **AC12. Run starts.** Given no open run, when an ad is credited at T, then a run opens with `started_at` T, `ends_at` T + 120 h, `ads_counted` 1, and the target and bonus copied from config.
- [ ] **AC13. Bonus pays once.**
  - When the 100th credited ad lands before `ends_at`.
  - Then one `ad_bonus` row of +`bonus_units` is written in the same transaction, and the run is completed.
  - A replayed callback for that ad does not pay it again.
- [ ] **AC14. Run expires.** Given a run at 87 when `ends_at` passes, then no bonus is paid, and the next credited ad opens a new run at 1. An ad at exactly `ends_at` belongs to the new run.
- [ ] **AC15. Config change mid-run.** Lowering `bonus_ads_required` to 80 during a run leaves that run's target at 100. New runs use 80.
- [ ] **AC16. Refused ads don't count.** `window_cap`, expired and used outcomes never count toward a run.

### Not sendable
- [ ] **AC17.** After 10 ad credits and one bonus, `sendable_units` is unchanged. A send above it gets 402 `insufficient_sendable_points`.

### App
- [ ] **AC18. Earn card shows the server's numbers.**
  - It shows the reward per ad, "N of 10 ads left", and the next-slot time when fewer than 10 are left (hidden at 10).
  - It shows bonus progress ("37 of 100 ads · ends Thu, 18 Dec, 3:15 PM"), or the offer before a run starts. With the bonus off, the progress block is hidden.
  - The Points hub row shows ads left.
- [ ] **AC19. Capped.** At 0 left, the Watch button is replaced by the capped line with the next-slot time. When that time passes on screen, the status is read again once (one timer, cleared on blur and unmount) and the button returns.
- [ ] **AC20. Bonus moment.** When a credit includes the bonus, the granted note says so (copywriter's words). History shows "Watched an ad" and the bonus row with its own label.
- [ ] **AC21. Existing phases unchanged.**
  - closedEarly, noFill, slow (over 8 s), gave up (60 s, the late credit shows on the next read), offline, throttled, `ads_disabled` (EmptyState "Ads are off for now") behave as the Phase 1 tests describe.
  - Tapping Watch twice quickly starts one ad.
- [ ] **AC22. Ad requests carry nothing personal.**
  - A unit test asserts the request options equal the allowlist: non-personalized, `customData` = token, nothing else.
  - The token shape is `^[A-Za-z0-9_-]{43}$`.
- [ ] **AC23. SDK isolation.**
  - Only `adMobAdsGateway.ts` imports `react-native-google-mobile-ads`, and lazily (a boundary test).
  - The SDK starts only after the explainer is accepted and a token is issued.
- [ ] **AC24. Report this ad.** After an ad closes, "Report this ad" opens a mail draft to support@gradely.ph with the date and time filled in.
- [ ] **AC25. Release guards.**
  - A `production` EAS build fails if either unit env is empty, is a Google sample unit (`ca-app-pub-3940256099942544/…`), or has a publisher other than `7865145800181709`.
  - It also fails if `app.json` carries a sample app ID.
- [ ] **AC26. Android: no advertising ID.** The built AAB has no `com.google.android.gms.permission.AD_ID` (`aapt2 dump permissions`).
- [ ] **AC27. iOS: no tracking.** The iOS build has `NSPrivacyTracking false`, no `NSUserTrackingUsageDescription`, and no ATT prompt.
- [ ] **AC29. Request configuration is exact.** A unit test asserts that `setRequestConfiguration` receives exactly `{ maxAdContentRating: T, tagForChildDirectedTreatment: false, tagForUnderAgeOfConsent: false, publisherPrivacyPersonalizationState: 'disabled' }`, before `initialize()`.
- [ ] **AC30. UMP.**
  - Given `gatherConsent` resolves `canRequestAds: false` (the EEA form was declined or is pending), when the user taps Watch, then no ad is loaded, the SDK is not started, the `consentNeeded` note shows, and no point is credited.
  - In the PH (not required), the flow goes straight on.
  - The "Ad privacy choices" row appears in Settings only when the privacy options status is `REQUIRED`, and opens Google's form.
  - QA tests this on a device with UMP debug geography EEA (`AdsConsent.requestInfoUpdate` debug settings, used in tests only).
- [ ] **AC28. Account deletion.** Deleting an account removes its tokens, `ad_rewards` and runs (cascade), consistent with "delete everything".

---

## Data model (reviewer-api MySQL 8; all additive and reversible, no existing data changed)

### `ad_reward_tokens`

| column | type | null | default | notes |
| :- | :- | :- | :- | :- |
| `id` | BIGINT UNSIGNED PK | no | auto | |
| `user_id` | UUID | no | | FK `users`, ON DELETE CASCADE, indexed |
| `token_hash` | CHAR(64) | no | | SHA-256 hex of the 32-byte base64url token; UNIQUE. The raw token is never stored |
| `platform` | VARCHAR(10) | no | | `AppPlatform` enum |
| `expires_at` | TIMESTAMP | no | | issued + `token_ttl_minutes` |
| `consumed_at` | TIMESTAMP | yes | NULL | set on any final outcome |
| `created_at` | TIMESTAMP | no | CURRENT | index for the prune |

### `ad_rewards` (one row per verified callback for our unit with a known token)

| column | type | null | default | notes |
| :- | :- | :- | :- | :- |
| `id` | BIGINT UNSIGNED PK | no | auto | |
| `user_id` | UUID | no | | FK `users`, CASCADE |
| `ad_reward_token_id` | BIGINT UNSIGNED | yes | | FK `ad_reward_tokens`, ON DELETE SET NULL, UNIQUE |
| `admob_transaction_id` | VARCHAR(64) | no | | **UNIQUE**: the idempotency key for credits |
| `ad_unit` | VARCHAR(32) | no | | |
| `outcome` | VARCHAR(20) | no | | `AdRewardOutcome`: `credited`, `window_cap`, `expired_token`, `used_token` |
| `units` | INT UNSIGNED | no | 0 | |
| `point_transaction_id` | BIGINT UNSIGNED | yes | | FK `point_transactions`, ON DELETE SET NULL, UNIQUE |
| `created_at` | TIMESTAMP | no | CURRENT | the credit time (server clock, UTC) |

- Index `(user_id, outcome, created_at)` serves the rolling count and `next_slot_at`.
- Unknown-token and foreign-unit callbacks have no user, so they are **logged only**, not stored.

### `ad_bonus_grants` (replaces `ad_bonus_runs`; database-architect, 13 Dec)

Ed's final decision makes the bonus a true rolling 120 h window, not a run, so there is no run to store. One row per bonus paid:

| column | type | null | default | notes |
| :- | :- | :- | :- | :- |
| `id` | BIGINT UNSIGNED PK | no | auto | |
| `user_id` | UUID | no | | FK `users`, CASCADE, indexed (latest grant = `ORDER BY id DESC LIMIT 1`) |
| `ad_reward_id` | BIGINT UNSIGNED | no | | **anchor**: the credited ad that reached the target. FK `ad_rewards`, CASCADE (goes with its ad at the prune), UNIQUE |
| `point_transaction_id` | BIGINT UNSIGNED | yes | | FK `point_transactions`, SET NULL, UNIQUE (the `ad_bonus` ledger row) |
| `created_at` | TIMESTAMP | no | CURRENT | |

- Bonus count, in the same transaction as each credit: `anchor` = the account's latest grant's `ad_reward_id` (none → 0); `count = credited ad_rewards with id > anchor AND created_at > now − bonus_window_hours`. At `bonus_ads_required`, write the `ad_bonus` ledger row and the grant. An ad never counts twice; a missed slot resets nothing; old ads age out.
- Progress shown = that same count ("X of 100 in the last 5 days"); `bonus.run_ends_at` no longer exists (backend-laravel/tech-lead to adjust the status contract).
- No snapshot of target or amount: they apply at the moment of the count, and the ledger row keeps the units paid.

### Changes from the tables above (database-architect, 13 Dec)
- `ad_reward_tokens`: index `(user_id, consumed_at, expires_at)` serves the user FK and an account's live-token lookups (live = `consumed_at IS NULL AND expires_at > now`). Tokens hold **no** slot: the cap counts credited ads only and is re-checked at credit (D7; backend-laravel 13 Dec, approved in review). `created_at` index for the prune. MySQL CHECK `expires_at > created_at`.
- `ad_rewards`: `(user_id, outcome, created_at)` serves the cap count, the bonus count (`id > anchor` read from the same index) and `next_slot_at` (`MIN(created_at)`, one index read), all proven with `EXPLAIN` on MySQL 8.4. Extra `created_at` index for the prune and `points:ads-report`. MySQL CHECK `outcome = 'credited' OR units = 0`.
- `users.age_confirmed_at` TIMESTAMP NULL (Ed, 13 Dec: "I'm 16 or older" checkbox). Server time of the confirmation only, no birthdate; existing accounts stay NULL (no backfill). Not mass-assignable; set by the sign-up service.
- Config keys: `bonus_period_hours` is renamed `bonus_window_hours` (`POINTS_ADS_BONUS_WINDOW_HOURS`). Code defaults are Ed's values (`units_per_ad` 2, 10 per 12 h, 100 in 120 h → `bonus_units` 20); `enabled_android`/`enabled_ios` default false; `bonus_enabled` defaults true (legal cleared it, still under the platform switches).

### `point_transactions`
- No new columns.
- `PointTransactionType` gains `AdReward = 'ad_reward'` and `AdBonus = 'ad_bonus'`. VARCHAR(20) already fits both.
- Ledger `idempotency_key` (uuid):
  - for an ad, a v5 UUID of `admob:{transaction_id}`;
  - for a bonus, a v5 UUID of `ad-bonus:{run_id}`.
  - The namespace is a fixed constant, as `WelcomeBonusService` does. This is defence in depth on the existing `(user_id, idempotency_key)` unique index.
- The `users` table is unchanged; balances are updated as for every ledger row.

**Prune** (scheduled daily in `routes/console.php`): delete tokens and `ad_rewards` rows older than `retention_days`. Runs that ended more than `retention_days` ago go too. Ledger rows are never touched.

---

## API contract (base `/v1`, existing envelopes and error shape)

The app is not on any store yet, so the Phase 1 shapes change in place. Once released, only additive changes are allowed.

New `ApiErrorCode`s:

| code | HTTP |
| :- | :- |
| `ads_disabled` | 403 |
| `window_cap` | 429 |

### `GET /points/ads/status?platform=android|ios`
- Auth `auth.jwt`; throttle `ad-status` 60/min/user.
- 422 `validation_failed` if `platform` is missing or invalid.
- 200 `result`:

```json
{
  "enabled": true,
  "reason": null,
  "units_per_ad": 4,
  "ads_per_window": 10,
  "window_hours": 12,
  "ads_left": 7,
  "next_slot_at": "2026-12-14T12:00:00Z",
  "can_watch": true,
  "balance_units": 572,
  "sendable_units": 400,
  "bonus": {
    "ads_required": 100,
    "bonus_units": 0,
    "period_hours": 120,
    "ads_counted": 37,
    "run_ends_at": "2026-12-18T07:15:00Z"
  }
}
```

The numbers above illustrate the shape only; the real amounts come from config.

| field | type | rule |
| :- | :- | :- |
| `reason` | `null \| "ads_disabled" \| "window_cap"` | first that applies |
| `can_watch` | bool | `reason === null` |
| `next_slot_at` | string \| null | ISO UTC; null when `ads_left === ads_per_window` |
| `bonus` | object \| null | null when `bonus_enabled` is false |
| `bonus.ads_counted` | int | 0 with no open run |
| `bonus.run_ends_at` | string \| null | null with no open run; `ads_required` and `bonus_units` come from the open run's snapshot, else config |

- When disabled, the counts are still filled (`ads_left` from the ledger).
- `next_reset_at` is **removed**, replaced by `next_slot_at`.

### `POST /points/ads/tokens`
- Auth; throttle `ad-token` 30/min/user.
- Body: `{ "platform": "android" | "ios" }`.
- 201 `result`: `{ "token": string (43-char base64url), "expires_at": string, "ads_left": int, "next_slot_at": string | null }`. `ads_left` is the count before this ad.
- Errors: 403 `ads_disabled`; 429 `window_cap`; 429 `too_many_requests`; 422 `validation_failed`.
- No `Idempotency-Key`: a token moves no points, and an unused one expires.

### `GET /points/ads/ssv` (public; throttle `admob-ssv` 600/min/IP)
Rules are in the next section. Responses:

| case | status |
| :- | :- |
| missing parameters | 400 |
| bad signature, unknown key, unsigned tail, repeated key | 403 (logged warning) |
| every verified callback, credited or not | 200 `{ success: true, message: "Callback received." }` |

Full URL to enter in AdMob: `https://reviewer-api.gradely.ph/v1/points/ads/ssv`.

### `GET /points/transactions`
- Rows may now be `type: "ad_reward"` or `"ad_bonus"`.
- Other fields are null as for `welcome_bonus`.
- The existing query-count test is extended with both types.

---

## AdMob SSV verification (port of gradely-api; backend-laravel)

**What is signed.**
- The signed message is the **raw** `QUERY_STRING` up to, not including, `&signature=`. It is never parsed and re-encoded.
- Only `&signature=…&key_id=…` may follow it.
- `ad_unit`, `custom_data` and `transaction_id` are read from the signed part only. A repeated key is refused.

**The key.**
- The signature is ECDSA P-256 / SHA-256, DER, base64url.
- The key comes from `admob_keys_url` by `key_id` and is cached 12 h.
- An unknown `key_id` refetches at most once a minute.
- An empty key list is never cached.

**Fields ignored.** `reward_amount`, `reward_item` and `user_id` are ignored. The app never sets a user id.

**`AdRewardService::creditFromAdMob`** (one `DB::transaction`) checks the ad unit against the allowlist, then:
1. Lock the token row by hash. Missing → log `unknown_token`, return.
2. Lock the user (`findByIdForUpdate`) before any other read.
3. `admob_transaction_id` exists → `duplicate`, return. The UNIQUE violation is also caught as a duplicate.
4. Token consumed → record `used_token`; expired → record `expired_token`. Consume, return.
5. Count `credited` rows in `(now − window_hours, now]`. If ≥ `ads_per_window`, record `window_cap`, consume, return.
6. `PointLedgerService::grantAdReward($lockedUser, units_per_ad, key)`, then the `ad_rewards` row (`credited`), then consume the token.
7. If the bonus is on:
   - find the open run, or open one;
   - increment `ads_counted`;
   - if it reaches the target, `PointLedgerService::grantAdBonus(...)` and complete the run.
8. Log one structured line. No event, no mail.

**Laravel layers** (follow `reviewer-api/CLAUDE.md`):

| Layer | Classes |
| :- | :- |
| FormRequests | `AdStatusRequest`, `IssueAdTokenRequest`, `AdMobSsvRequest` (ported; 400 on failure) |
| DTOs | `AdSettingsData`, `AdStatusData`, `AdBonusProgressData`, `IssuedAdTokenData`, `AdMobRewardData` |
| Controllers | `AdStatusController@show`, `AdTokenController@store`, `AdMobSsvController@__invoke` |
| Services | `AdRewardService` (`status`, `issueToken`, `creditFromAdMob`), `AdBonusRunService`, `AdMobSignatureVerifier` (ported), `AdWindowCalculator` |
| Repositories | `AdRewardTokenRepositoryInterface` / `EloquentAdRewardTokenRepository`, `AdRewardRepositoryInterface` / `EloquentAdRewardRepository`, `AdBonusRunRepositoryInterface` / `EloquentAdBonusRunRepository`, all bound in `RepositoryServiceProvider` |
| Resources | `AdStatusResource`, `AdTokenResource` |
| Enums | `AdRewardOutcome`, `PointTransactionType` (+2) |
| Exceptions | `InvalidAdMobCallbackException` (403), `AdMobKeysUnavailableException` (503, so AdMob retries) |
| Limiters | `ad-status`, `ad-token`, `admob-ssv` in `AppServiceProvider` |
| Console | `points:ads-test-credit {email}` (registered only when `allow_test_credit` and env local/testing), `points:ads-report {--hours=24}` (outcome counts), daily prune |

---

## App work (mobile-react-native)

Read the Expo SDK 57 docs first (AGENTS.md).

**Native**
- Add `react-native-google-mobile-ads` (D11).
- `app.json` plugin entry:
  - `androidAppId` `ca-app-pub-7865145800181709~1426225636`, `iosAppId` `ca-app-pub-7865145800181709~8114263776` (public; literal, as in gradely-app);
  - `delayAppMeasurementInit: true`;
  - gradely-app's `skAdNetworkItems` list;
  - no `userTrackingUsageDescription`.
- Keep `blockedPermissions` as is.
- Add `ios.privacyManifests` with `NSPrivacyTracking: false` and the collected types legal-compliance lists in T1.

**`src/features/points/ads/`**
- `adMobAdsGateway.ts`: port of gradely-app `adsSdk.ts`, the only file that names the package (lazy `require`).
  - Before `initialize()` it calls `setRequestConfiguration({ maxAdContentRating: MaxAdContentRating.T, tagForChildDirectedTreatment: false, tagForUnderAgeOfConsent: false, publisherPrivacyPersonalizationState: 'disabled' })` (D9). A unit test asserts this object exactly.
  - It also exposes `gatherConsent(): Promise<{ canRequestAds: boolean }>` and `showPrivacyOptions()` over `AdsConsent` (D10).
- `rewardedAdFlow.ts` gains one step and one phase: `gatherConsent` between the token and the SDK start, and the `consentNeeded` phase. All existing phases and timings are unchanged.
- `src/features/settings`: an "Ad privacy choices" row, shown only when the privacy options are required.
- `adRequestOptions.ts` plus its test: the port with the allowlist (AC22).
- `adUnitId.ts`:
  - with the dummy API in dev, the dummy unit;
  - in `__DEV__`, Google's test units;
  - otherwise the literal `process.env.EXPO_PUBLIC_ADMOB_REWARDED_ANDROID` / `_IOS`;
  - else null.
- `getAdsGateway.ts`: dummy when mocked, the AdMob gateway when a unit ID exists, else `noAdsGateway`. Replace the "Phase 2" comment.
- `adsBoundary.test.ts`: the package is imported nowhere else.

**API and screens**
- `src/api/pointAds.ts`:
  - send `platform` (`Platform.OS`);
  - map `next_slot_at` (nullable) and `bonus`;
  - drop `nextResetAt`;
  - `issueAdToken` sends the body.
- `src/api/points.ts`: `KnownPointTransactionType` gains `ad_bonus`.
- `src/api/mock/mockAds.ts` and the mock seed: the rolling window, bonus runs and the new fields, so the dummy API matches reviewer-api.
- `earnView.ts`, `EarnStatusCard.tsx` and the hub row:
  - "N of 10 left";
  - the next-slot line;
  - the capped line;
  - the bonus progress block (new component `EarnBonusProgress.tsx`);
  - the bonus in the granted note.
  - Times are formatted with `timeZone: 'Asia/Manila'`.
- `useAdStatus.ts`: one `setTimeout` to `next_slot_at` while capped and focused that re-reads once, cleared on blur and unmount.
- `historyRows.ts`: the `ad_bonus` label and icon.
- `ReportAdLink.tsx`: shown on the closed/granted note (D12).

**Guards**
- `app.config.js` `assertReleaseEnvironment` adds AC25. It reads env only and never writes any of it into the config, so the fingerprint is not changed by env.
- `.env.example`: commented `EXPO_PUBLIC_ADMOB_REWARDED_*`.

**Unchanged:** `rewardedAdFlow.ts` timings and existing phases, `EXPO_PUBLIC_EARN_POINTS` (the JS-only switch that hides Earn), and the explainer and its SQLite flag.

---

## Consent, privacy and store forms (legal-compliance, T1)

**Already covered elsewhere (don't duplicate).** legal-compliance is updating the legal pages and writing `gradely-system/reviewer-store-age-and-ads-forms.md` in parallel. That file is the source for:
- the Play target audience: 16–17 and 18+, outside the Families policy;
- the content rating questionnaires;
- the Play Data safety and App Store privacy label selections for ads;
- Contains ads;
- Advertising ID = No.

T1 below covers only what that file does not.

**Legal basis**
- Port `reward-credits-compliance.md` §1–§3 to Reviewer: the data inventory, the DPA Sec. 12(f) legitimate interest assessment and the NPA safeguards.
- Cover the 16-and-up audience: 16–17-year-olds are minors under PH law. Keep the D9 settings and their reasoning.
- Cover EEA/UK users through UMP (D10).

**Policy check on the bonus.** Check "watch 100 ads for a bonus" against AdMob's rewarded-ads and invalid-traffic policies (support.google.com/admob/answer/7313578). The bonus ships behind `bonus_enabled` (off) until T1 clears it.

**Text to change**
- `gradely-landing/lib/reviewerLegalContent.ts:95` claims "The app has no analytics and no ads…". Give replacement privacy text and a terms line: ads are optional, ad points can't be sent, and points can be removed for invalid traffic.
- List every other "no ads" claim in the Reviewer store listing and review notes.

**Store forms:** see `gradely-system/reviewer-store-age-and-ads-forms.md`. T1 adds only:
- the iOS privacy manifest collected-types list for T5;
- the review note: ads may not fill until AdMob reviews the newly linked app.

**`app-ads.txt`:** confirm that the existing line covers publisher `pub-7865145800181709` and that the Reviewer listings name `https://gradely.ph`. No file change expected.

**UMP:** shipped (D10). Privacy-policy text names Google's consent form for EEA and UK users and the "Ad privacy choices" row.

---

## AdMob console steps (Ed)

Done 13 Dec:
- both apps;
- both rewarded units;
- account-wide blocking;
- max rating T.

Still to do, in order:
1. **After T3 is deployed to production:** AdMob → Apps → Gradely Reviewer (Android) → Ad units → "Reviewer Earn points rewarded" → Advanced settings → Server-side verification → set the callback URL to `https://reviewer-api.gradely.ph/v1/points/ads/ssv` → **Verify URL**. Expect "verified" (the API answers 200 and credits nothing). Save. Repeat for the iOS unit.
2. AdMob → **Privacy & messaging** → create and publish the **European regulations (GDPR)** message for both Reviewer apps. Include the UK. Use the default consent options and the privacy policy URL `https://gradely.ph/reviewer/privacy`. UMP shows nothing without it (D10).
3. AdMob → Settings → **Test devices**: add your iPhone and Android phone before tapping any ad on a production build. Never click a live ad.
4. **After each store listing is live:** AdMob → the app → App settings → **Link to app store**. Make sure the listing's developer website is `https://gradely.ph`. AdMob then checks `app-ads.txt` and reviews the app (a few days). Serving is limited until then.
5. Give the team nothing new. The unit IDs are already in this spec. Set the EAS and server env (next section) when T5 and T3 ship.

---

## EAS and server environment

**EAS `production` environment** (plain-text visibility, since these are public):
- `EXPO_PUBLIC_ADMOB_REWARDED_ANDROID=ca-app-pub-7865145800181709/3226392468`
- `EXPO_PUBLIC_ADMOB_REWARDED_IOS=ca-app-pub-7865145800181709/1520935263`
- `EXPO_PUBLIC_EARN_POINTS=true` when Earn goes live. This is JS-only, so an OTA can turn it on later. The SDK itself can only arrive in a store build.

**reviewer-api production `.env`:**
- `ADMOB_REWARDED_AD_UNITS=3226392468,1520935263`
- `POINTS_ADS_UNITS_PER_AD` and `POINTS_ADS_BONUS_UNITS`: from the economics doc.
- `POINTS_ADS_PER_WINDOW=10`, `POINTS_ADS_WINDOW_HOURS=12`, `POINTS_ADS_BONUS_ADS_REQUIRED=100`, `POINTS_ADS_BONUS_PERIOD_HOURS=120`.
- `POINTS_ADS_ENABLED_ANDROID` / `_IOS` / `POINTS_ADS_BONUS_ENABLED`: Ed switches these on.
- Then `php artisan config:cache`.

---

## Risks

| Risk | Mitigation (default) |
| :- | :- |
| **Fraud**: emulators, multiple accounts, replays | Signed SSV only; a hashed one-time token tied to the account, valid 60 min; UNIQUE `transaction_id`; the cap on the server; AdMob's invalid-traffic deductions; terms removal clause. Multiple accounts are capped per account only. Accepted; watch `points:ads-report` |
| **Bonus fails AdMob policy** (encourages excessive viewing) | `bonus_enabled` off until legal T1 clears it |
| **Bonus target unreachable in practice** (100 = every slot for 5 days) | Open question 2; the values are config |
| **16–17-year-olds see unsuitable ads** (rating T) | Blocked sensitive categories, NPA, "Report this ad". The rating can be lowered in the console and in code together |
| **Under-16 users sign up anyway** (no age check today) | Store target audience 16+. Whether to ask for age at sign-up is Open question 4 (legal is recommending) |
| **EEA/UK user declines consent** | No ad, no point, a clear note (AC30). Buying still works |
| **Lower revenue from rating T** (−18–41%) | finance-specialist accounts for it in the economics doc |
| **Limited fill until store link and AdMob review**: Apple's reviewer may see "No ad ready" | Review note; the noFill state already handled; link listings right after approval |
| **Own impressions count as invalid traffic** (production-only testing) | Test devices registered first. Unverified: whether test ads on real units send SSV. QA confirms with the first impression; otherwise one or two real impressions, no clicks |
| **SDK cannot arrive by OTA** | The store build carries it (Open question 3). The fingerprint changes on purpose; resolve the runtimes before the next OTA |
| **Advertising ID merged back into the AAB** | AC26 `aapt2` release gate |
| **Late callback after the cap** (D7) | Logged, rare; the user sees "gave up" text; documented |
| **AdMob keys endpoint down** | 503, so AdMob retries; the cache keeps the last good keys 12 h |
| **Growth of `ad_rewards`** (about 20 rows/user/day) | Indexed and pruned at 90 days |

---

## Tasks

Order: economics → legal/db → backend → copy → app → QA → review → tests.

| # | Owner | Task | Done when |
| :- | :- | :- | :- |
| T0 | finance-specialist | `docs/specs/reviewer-ad-points-economics.md` (in progress): `units_per_ad`, `bonus_units`, the window and bonus check, the T rating's −18–41% revenue | Signed values for every **economics doc** key in the config table; worked examples in integer units |
| T1 | legal-compliance | `reviewer-admob-earn-legal.md`, without repeating `reviewer-store-age-and-ads-forms.md`: data inventory and LIA (16+), bonus policy check, privacy and terms text (ads, UMP, ad points not sendable), every "no ads" claim (file:line), iOS manifest types, review note, `app-ads.txt` check | File written; bonus verdict stated; manifest list handed to T5 |
| T2 | database-architect | 3 migrations (`ad_reward_tokens`, `ad_rewards`, `ad_bonus_runs`) per the Data model, with `down()` | Migrate and rollback clean on MySQL and SQLite; FK and index list matches |
| T3 | backend-laravel | Layers, endpoints, SSV port, ledger `grantAdReward` / `grantAdBonus`, config, limiters, commands, prune | Feature tests for AC1–AC17 and AC28 (P-256 test key fixture as in gradely-api), the query-count test on history, pint and test green in Docker |
| T4 | copywriter | `reviewer-admob-earn-copy.md`: next-slot, capped (rolling), bonus offer, progress, run ended, bonus granted, history `ad_bonus` label, Report this ad (subject and body), explainer line for the bonus | Every string listed with its file; no-contraction style |
| T5 | mobile-react-native | App work section: SDK, gateway, request configuration, UMP step and Settings row, unit IDs, allowlist, boundary test, API mapping, mock parity, earn and bonus UI, slot timer, report link, guards, manifest | AC18–AC30 covered by Vitest; typecheck, lint and test green; `npx expo config` shows the plugin; guard proven by a dry run with empty and sample IDs |
| T6 | qa-tester | `reviewer-admob-earn-qa.md`: case list and production-device script (test devices, Verify URL, cap at 10, slot re-open, bonus with lowered config on the test server, noFill, offline, closed early, UMP with debug geography EEA) | Every AC mapped to a case; device script runnable on a production build |
| T7 | code-reviewer | Review T2, T3 and T5 against this spec and both CLAUDE.md files | No blocking findings |
| T8 | test-runner | Run the api suite in Docker and the app suite | All green, reported |

Parallel groups:
- T0 ∥ T1 ∥ T2 (T1 needs no code).
- T3 after T2.
- T4 ∥ T3.
- T5 after T3's contract is frozen (it can start on the mock at once) and T4.
- T6 ∥ T5.
- T7 → T8.

**Ed:** the console steps after T3 is deployed; the env values after T0 and T1.

## Open questions for Ed (each with the default taken)

1. **Window type.** Default: **rolling 12 h** (D2). The alternative is fixed 00:00/12:00 Manila rounds (simpler words, but 20 ads possible around noon).
2. **Bonus reachability.** 100 ads in 5 days = all 10 slots of 10, no misses. Default: keep 100/120 h as config and let finance propose (for example 80, or 7 days).
3. **When the SDK ships.** Default: **in the first store build (1.0)**, with ads off by server switch until Ed turns them on. The alternative is a 1.1 store build later, since an OTA can't add it.
4. **Ask for age at sign-up?** legal-compliance is recommending an answer in `reviewer-store-age-and-ads-forms.md`. Default until Ed decides: no age question, with the store audience 16+ and D9 as written. If Ed adds an age question, it is its own spec (it touches the account API and onboarding), and D9 stays.
5. **UMP.** Decided by Ed 13 Dec: ship it (D10). The only decision left is Ed publishing the EU/UK message in AdMob.
6. **Bonus switch.** Default: the bonus stays **off** until legal T1 clears the AdMob policy.
7. **Backend OK.** This needs 3 new reviewer-api tables and no phone database change. Default: proceed once Ed approves this spec.

## Progress log
- [backend-laravel] T3 done (13 Dec): ad status/token/SSV endpoints, AdMob SSV verifier port, rolling 10/12 h cap (credited ads only, re-checked at credit), rolling 100/120 h bonus, age_confirmed on register + Google/Apple (native and web), points:ads-report, points:ads-test-credit (local), daily prune; status `bonus` has no `run_ends_at`; api suite 768 passed, pint clean (Docker)
- [database-architect] T2 done: ad_reward_tokens, ad_rewards, ad_bonus_grants (rolling-window anchor, replaces ad_bonus_runs), users.age_confirmed_at, models, factories, `points.ads` config; migrated locally, rollback tested on MySQL, api suite 697 passed (13 Dec)
- [legal-compliance] 13 Dec: 16+ and ads text in gradely-landing/lib/reviewerLegalContent.ts, store forms in ../../reviewer-store-age-and-ads-forms.md done (tests not run: no shell)
- [tech-lead] spec written
- [copywriter] T4 (Copy (final), Earn + sign-up age checkbox) done 13 Dec; screen review copy in reviewer-screen-review.md

## Decisions (Ed, 13 Dec 2026) — FINAL, supersede any default above
- Points per ad: **2 units (0.5 point)** — `units_per_ad = 2`.
- Cap: **10 server-verified ads per rolling 12 hours** per account (slot returns 12 h after it was used).
- Bonus: **100 server-verified ads within any rolling 5 days (120 h) → 20 units (5 points)**; repeatable; each ad counts toward one bonus only; a missed slot resets nothing.
- Build approved: 3 new reviewer-api tables, no phone-database change; AdMob SDK in the next production store build; ads OFF on the server until Ed switches them on. No commit/push/deploy until Ed asks.
- Audience 16+; AdMob max ad content rating T (account-wide); gambling/dating/sexual/alcohol categories blocked.
- (Ed 13 Dec, after legal review) Ad rating per platform: **Android requests maxAdContentRating G**, **iOS requests T** (AdMob account max stays T). Play content rating likely "Everyone"; iOS age rating = Override to Higher Age Rating **16+** (Ed's App Store Connect step).
- (Ed 13 Dec) **Required unticked "I'm 16 or older" checkbox at sign-up** (all sign-up paths incl. Google/Apple first sign-in); server stores only that it was confirmed + when (reviewer-api schema change APPROVED). No birthdate.
- (Ed 13 Dec) **Ad points never expire** (same as bought points).
- Bonus window is a **true rolling 120 h** (any 5 consecutive days), as approved — not a run that starts at the first ad. Show progress as "X of 100 in the last 5 days".
- Apple requires an in-app way to report an inappropriate ad → mobile task.
- Legal: bonus fits AdMob rewarded policy if bonus progress shows before every ad and bonus points are non-sendable. Legal text updated in gradely-landing/lib/reviewerLegalContent.ts (uncommitted, gated); store answers in gradely-system/reviewer-store-age-and-ads-forms.md.

---

## Copy (final)

Owner: copywriter (T4), 13 Dec 2026. Strings live in code today (no translation files), so the keys below are for reference and tests. This section **supersedes** every earlier wording in this spec and in `reviewer-screen-review.md` batch A, including "this round", "Next round at", "ends Thu, 18 Dec, 3:15 PM" and "+0.5 point".

**Rules used**
- Rolling window only. The words "round", "reset" and "every 12 hours" are never used. Bonus is "in the last 5 days", with no end time.
- Amounts come from `describePoints(units)`: "point" only for exactly 1, so 2 units is "0.5 points" and the bonus is "5 points". Never "0.5 point".
- Times come from `next_slot_at`, always shown in Asia/Manila ("8:00 PM"). Pass `timeZone: 'Asia/Manila'` every time, not the phone's zone (AC11).
- App style: no contractions. The one exception is Ed's checkbox label, "I'm 16 or older", used as he wrote it.
- The bonus is an offer, never a promise. No "you will get", no "easy", no "do not miss".
- Legal condition (bonus fits AdMob policy): the bonus progress must show before every ad. It is therefore also a line in the pinned footer, directly above the Watch button (`earn.footer.bonus`). A status card the user has scrolled past does not meet it.

### 1. Earn screen: status card (`EarnStatusCard`, `earnView.ts`)

| key | text | notes |
| :- | :- | :- |
| `earn.title` | Earn points | existing. Eyebrow `POINTS` |
| `earn.reward` | Each finished ad is +0.5 points. | `+{describePoints(unitsPerAd)}` |
| `earn.adsLeft` | 7 of 10 ads left | always `{n} of {max} ads left`, also for 1 ("1 of 10 ads left") |
| `earn.nextAd.partial` | One more ad at 8:00 PM. | when 0 < ads left < 10; hidden at 10 of 10 |
| `earn.nextAd.capped` | Next ad at 8:00 PM. | when 0 left (status card line) |
| `earn.card.a11y` | Each finished ad is +0.5 points. 7 of 10 ads left. One more ad at 8:00 PM. Bonus: 37 of 100 ads in the last 5 days. | one label for the card; drop the parts that are hidden |
| `earn.skeleton.a11y` | Loading ad status | existing |

### 2. Bonus block (`EarnBonusProgress`, hidden when `bonus` is null)

| key | text | notes |
| :- | :- | :- |
| `earn.bonus.eyebrow` | BONUS | |
| `earn.bonus.progress` | 37 of 100 in the last 5 days | Ed's format. `{counted} of {required} in the last {periodHours/24} days`. 0 shows "0 of 100 in the last 5 days" |
| `earn.bonus.offer` | Watch 100 ads in any 5 days for +5 points. | always shown under the progress |
| `earn.bonus.expiry` | Ads you watched more than 5 days ago stop counting. | muted, last line. Keeps the card honest: the count can go down |
| `earn.bonus.a11y` | Bonus. 37 of 100 ads in the last 5 days. Watch 100 ads in any 5 days for 5 more points. | one label for the block |

### 3. Pinned footer (`EarnFooter`)

| key | text | notes |
| :- | :- | :- |
| `earn.footer.bonus` | Bonus: 37 of 100 in the last 5 days | one line above the button; hidden only when `bonus` is null. Also above "Try again" |
| `earn.footer.watch` | Watch an ad · +0.5 points | existing pattern. a11y: "Watch an ad to earn 0.5 points" |
| `earn.footer.loading` | Loading ad… | a11y "Getting an ad ready" (existing) |
| `earn.footer.adding` | Adding your points… | a11y "Adding your points". Replaces "Adding your point…" |
| `earn.footer.retry` | Try again | existing |
| `earn.footer.capped` | You have watched 10 ads. Your next ad is at 8:00 PM. | replaces the button (InfoNote, icon clock). `{adsPerWindow}` not hard-coded |
| `earn.footer.rule` | Points from ads stay with you and never expire. Why? | "Why?" is the link that opens `WhyAdPointsSheet`; a11y of the link: "Why points from ads cannot be sent". Replaces the separate "Why ad points stay with you" row |
| `earn.caption` | About 30 seconds, with sound. Uses mobile data. Close it early and you get no points. | in `earn.tsx`; replaces "...you get no point." |

### 4. Notes under the card (`describeNote`)

| key | phase | icon, tone | text |
| :- | :- | :- | :- |
| `earn.note.confirming` | confirming | clock, neutral | Adding your points… |
| `earn.note.granted` | granted | check, saved | +0.5 points. You have 143 points. (no balance: "+0.5 points.") |
| `earn.note.grantedBonus` | granted, bonus paid | check, saved | Galing! +0.5 points, and +5 points bonus for 100 ads. You have 148 points. (no balance: drop the last sentence) |
| `earn.note.slow` | slow (over 8 s) | clock, neutral | Your points are on the way. They will appear here on their own. |
| `earn.note.gaveUp` | idle, gave_up (60 s) | clock, neutral | Your points have not shown yet. If the ad counted, they will be added to your balance when they arrive. You can leave this screen. |
| `earn.note.notCounted` | optional: re-read shows the ad was refused (AC9, late callback at the cap) | info, neutral | That ad did not count, so no points were added. Try again at your next ad time. |
| `earn.note.closedEarly` | closedEarly | info, neutral | You closed the ad before the end, so no points this time. |
| `earn.note.noFill` | noFill | info, neutral | No ad is ready right now. Try again in a minute. |
| `earn.note.offline` | offline | wifi, neutral | Ads need the internet. You are offline. |
| `earn.note.throttled` | error, throttled | error, danger | Too many tries. Wait a minute, then try again. |
| `earn.note.server` | error | error, danger | Something went wrong on our side. Try again in a minute. |
| `earn.note.consentNeeded` | consentNeeded (D10) | info, neutral (not danger: declining is the user's choice) | Ads need your OK first. Tap Watch an ad to see your choices again. |

- "Galing!" is kept on purpose (Ed, 13 Dec), as on the Results screen. It appears only in the bonus note.
- The "slow" and "gave up" notes are the SSV-pending words. A refused callback is never shown as an error: the user only ever sees "gave up" or, if the app can tell, `earn.note.notCounted`.
- Page states (unchanged): "Ads are off for now" / "Earning points with ads is not available right now. You can still buy points." / button "Buy points".

### 5. Report this ad (`ReportAdLink`)

| key | text |
| :- | :- |
| `earn.report.label` | Report this ad |
| `earn.report.a11y` | Report this ad by email |
| `earn.report.mailto` | To: support@gradely.ph |
| `earn.report.subject` | Report an ad in Gradely Reviewer |
| `earn.report.body` | Hello Gradely,<br><br>I want to report an ad I saw in Gradely Reviewer.<br><br>Date and time: 13 Dec 2026, 8:15 PM<br><br>What was wrong with the ad:<br> |

- Date and time are filled in at tap time, in Asia/Manila, format `13 Dec 2026, 8:15 PM`. Nothing is read from the ad SDK. The last line is left empty for the user.

### 6. Ad explainer (`AdExplainerBody`)

Title: "Earn points by watching ads" (unchanged). Steps, in this order (each with the check icon):

| key | text | change |
| :- | :- | :- |
| `explainer.step.watch` | Watch an ad. It takes about 30 seconds and may play sound. Each finished ad is +0.5 points. | unchanged (already uses `describePoints`) |
| `explainer.step.early` | Close it early and you get no points. | was "no point" |
| `explainer.step.limit` | You can watch 10 ads in any 12 hours. Each one frees up 12 hours after you watched it. | was "10 ads a round. A new round starts every 12 hours." |
| `explainer.step.bonus` | Watch 100 ads in any 5 days and get a bonus of +5 points. Your count shows before every ad. | new. Shown only when `bonus` is not null. The component needs the bonus fields as props |
| `explainer.step.keep` | Points from ads stay with you. They cannot be sent to anyone, and they never expire. | was "...cannot be sent to anyone." |

- Unchanged: "Ads only play when you tap Watch an ad." and the Google privacy paragraph (legal-compliance owns it; it must match the Google consent form text). Buttons "Watch an ad" and "Not now".
- Numbers in steps come from `adsPerWindow`, `windowHours`, bonus `adsRequired`, `bonusUnits` and the period in days, never typed in.
- `WhyAdPointsSheet` body (bonus is new, so it needs one change): "Points from ads, including the ad bonus, are for your own exams. The ad rules do not let rewards from ads go to another person. Points sent to you cannot be sent on either. Points you buy can be sent. Points from ads never expire."

### 7. Points hub Earn row (`describeEarnRow`)

| state | subtitle | detail | a11y label |
| :- | :- | :- | :- |
| no status yet, online | Watch an ad | none | Earn points. Watch an ad. |
| no status yet, offline | Watch an ad | Needs the internet | Earn points. Watch an ad. Needs the internet. |
| status, ads left | Watch an ad · +0.5 points | 7 of 10 ads left | Earn points. Watch an ad to earn 0.5 points. 7 of 10 ads left. |
| status, capped | Watch an ad · +0.5 points | Next ad at 8:00 PM | Earn points. Watch an ad to earn 0.5 points. Next ad at 8:00 PM. |
| status, offline | Watch an ad · +0.5 points | Needs the internet | Earn points. Watch an ad to earn 0.5 points. Needs the internet. |

- Never a constant for the amount (fixes the +1 point bug, screen review A-1). The hub row never shows the bonus.
- Row hidden when the server says ads are off (unchanged).

### 8. Sign-up: "I'm 16 or older" (all create-account paths)

| key | text | notes |
| :- | :- | :- |
| `signup.age.label` | I'm 16 or older | Ed's wording. Unticked at first. Role checkbox, a11y label "I am 16 or older", state checked or not |
| `signup.age.error` | Tap the box to confirm you are 16 or older. | under the checkbox, danger tone, shown when the user taps Create account, Continue with Apple or Continue with Google while unticked |
| `signup.age.serverError` | We could not confirm your age. Tap the box and try again. | if reviewer-api refuses the confirmation |

- Placement: one checkbox above the Create account button, and the Apple and Google buttons use the same box. **Gap:** Apple and Google also appear on the Log in tab, where a first-time user can create an account. Either show the box on both tabs, or use this fallback after the server says the account is new (sheet): title "One more thing", body "Confirm you are 16 or older to finish making your account.", buttons "I am 16 or older" and "Cancel". Designer to choose; the text is ready either way.
- If Create account stays disabled until the box is ticked (as the form works today), the error line is needed only for Apple and Google.
- The legal note stays as is: "By continuing you agree to the Terms and Privacy Policy."

### 9. Code strings to replace (spec only, code not touched)

| file | now | final |
| :- | :- | :- |
| `earnView.ts` `describeAdsLeft` | 7 of 10 ads left this round / 1 ad left this round | `{n} of {max} ads left` |
| `earnView.ts` `describeNextRound` | Next round at 12:00 PM. | rename to `describeNextAd`: "One more ad at 8:00 PM." (partial) and "Next ad at 8:00 PM." (capped) |
| `earnView.ts` `describeCapped` | You have watched this round's 10 ads. More at 12:00 PM. | You have watched 10 ads. Your next ad is at 8:00 PM. |
| `earnView.ts` confirming note and footer | Adding your point… | Adding your points… |
| `earnView.ts` slow | Your point is on its way. It will show here by itself. | Your points are on the way. They will appear here on their own. |
| `earnView.ts` closedEarly | ...so no point this time. | ...so no points this time. |
| `earnView.ts` gave_up | Your point has not shown yet. It will be added to your balance when it arrives. You can leave this screen. | Your points have not shown yet. If the ad counted, they will be added to your balance when they arrive. You can leave this screen. |
| `AdExplainerBody.tsx` steps 2 and 3 | Close it early and you get no point. / You can watch 10 ads a round. A new round starts every 12 hours. | see section 6 |
| `AdExplainerBody.tsx` step 4 | ...cannot be sent to anyone. | ...cannot be sent to anyone, and they never expire. |
| `earn.tsx` caption | About 30 seconds. May play sound. Uses mobile data. Close it early and you get no point. | see section 3 |
| `hubView.ts` `describeEarnRow` | falls back to +1 point | see section 7 |

- Tests to update with them: `earnView.test.ts`, `hubView.test.ts`, `earnPointsOffCopy.test.ts`, `dummyAdsGateway.test.ts` if it asserts text. Add a test with `unitsPerAd = 2` that reads "0.5 points" everywhere.
- Also remember to rename the `earnView.ts` header comment "this round is used up" (code comment, not shown to users).

## Age confirmation API (orchestrator, 13 Dec 2026, default taken — supersedes Open question 4)
- `POST /auth/register` and the Apple and Google sign-in endpoints accept `age_confirmed` (boolean).
- Register: `age_confirmed` must be `accepted`; 422 on the field otherwise. The service sets `users.age_confirmed_at = now()` (server time).
- Apple/Google: if the sign-in would CREATE an account and `age_confirmed` is not true → 422, error code `age_confirmation_required`, no account or row written. The app then shows the copywriter's fallback sheet ("One more thing") and re-sends the same sign-in with `age_confirmed: true`. Existing accounts sign in without it and are never asked.
- So the checkbox sits on the Create account tab only; the Log in tab's Apple/Google buttons use the sheet. No new endpoint, no `/me` field.
- `bonus_enabled` defaults to **on** (legal cleared it with the pinned footer progress line); it is still behind the per-store ad switches, which default off.
