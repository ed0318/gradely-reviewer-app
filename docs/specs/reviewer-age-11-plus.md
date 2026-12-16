# Reviewer: minimum age 11 (birth month + year, parent role under 13)

Status: **APPROVED decisions (Ed, 16 Dec 2026); spec ready to build.** Owner: tech-lead.
Repos: `gradely-reviewer-api` (Laravel 12), `gradely-reviewer-app` (Expo SDK 57), `gradely-landing` (`lib/reviewerLegalContent.ts`).
Clients: mobile only (iOS and Android). Sign-up, buying and ads already need the internet; nothing new works offline and nothing new is stored on the phone.
Ships as: an API deploy plus a JS-only OTA (no `app.json`, native or package change), released together (see R1).

Read for this spec:
- api: `RegisterRequest`, `GoogleSignInRequest`, `AppleSignInRequest`, `CompleteAppleWebSignInRequest`, `NewAccountData`, `AppleSignInData`, `AppleWebSignInCompleteData`, `AuthService::register`, `SocialAuthService` (`createAccount`, `wouldCreateAccount`), `AppleWebSignInService::ensureAgeConfirmedForNewAccount`, `UserRepositoryInterface::create`, `UserResource`, `Admin/AdminAccountDetailsResource`, `ApiErrorCode`, migration `2026_12_13_000005_add_age_confirmed_at_to_users_table`, `tests/Feature/AgeConfirmationTest.php`. Pure-rule pattern to copy: `app/Support/SendableUnitsRule.php`.
- app: `features/account/{components/AgeCheckbox,components/AgeConfirmationDialog,hooks/useAgeBox,hooks/useAuthForm,actions,describeAccountError}.ts(x)`, `features/account/appleWeb/*`, `api/{auth,errors}.ts`, `api/mock/mockServer.ts`, `features/points/ads/{adRequestConfiguration,adMobAdsGateway,rewardedAdFlow}.ts`, `features/points/hooks/useRewardedAd.ts`, `app/points/buy.tsx`, `state/AccountProvider.tsx`, `lib/serverClock.ts`, `components/ComboBox.tsx`.
- notes: `../reviewer-store-age-and-ads-forms.md`, `../reviewer-play-data-safety.md`.

---

## Goal

**Who and why.** Grade 6 and Grade 7 students (11–12) can review with Gradely Reviewer, with a parent's agreement, child-safe ads and a parent prompt before buying, instead of being turned away by a 16+ rule.

**Observable outcome.**
- A person who gives a birth month and year that makes them 11 or 12 can make an account only after ticking "My parent or guardian agrees"; under 11 is refused and nothing is sent to the server; the phone keeps only the refusal time, for 24 hours (decision 7).
- `GET /v1/me` says `is_under_13: true` for them; every ad they watch is requested child-directed with max rating G (Android) / PG (iOS).
- Under-13 users see "Ask a parent before you buy" before the Buy points screen; everyone sees "Points are not real money" before buying.
- No "16" remains in the app's age copy, the API's messages or the Reviewer legal pages.

**How a failure is noticed.** API feature tests (T2) and the ad-configuration unit test (T5) fail on any regression; QA's device script (T7) checks the AdMob request on a real build.

## Ed's decisions (16 Dec, final)

1. Neutral age screen: birth month + year, nothing pre-filled, on email sign-up and on a first Google/Apple sign-in (same retry as `age_confirmation_required` today). Under 11 refused. Store month + year and when it was given.
2. Ages 11–12: in-app "My parent or guardian agrees" tick, required; store only when it was ticked. No parent email.
3. Sending and receiving points: unchanged for all ages.
4. Under 13 can buy, after an "Ask a parent before you buy" screen. "Points are not real money" shown to everyone before buying.
5. Ads: under 13 → child-directed + under-age-of-consent, max rating G Android / PG iOS. 13+ unchanged (G Android / T iOS). Non-personalised ads and the AD_ID block stay. `/me` exposes the flag.
6. All copy 16 → 11; legal age section rewritten; the "16-or-older confirmation" becomes the stored birth month/year; account deletion erases the new fields.
7. An under-11 refusal is remembered on the phone for 24 hours (Ed, 16 Dec, later the same day): SecureStore, the refusal time only (server clock), no birth date; email sign-up and first Google/Apple sign-in show the refusal instead of the form; it clears itself after 24 h; sign-out and hand-over do not clear it. Supersedes AC5's "for the rest of the app session".

## The age rule (single source; server and app implement the same rule)

Only month and year are known, so the rule never treats a child as older than they could be:

> A person **reaches age N on the 1st day of the month after their birth month, counting from year `birth_year + N`** (so a December birth reaches N on 1 January of `birth_year + N + 1`), on the Asia/Manila calendar.

- `band(today)`: `under_11` if 11 not reached; `eleven_to_twelve` if 11 reached and 13 not reached; `thirteen_plus` otherwise.
- `is_under_13` = 13 not reached today.
- Server: `today` = `CarbonImmutable::now('Asia/Manila')` (APP_TIMEZONE is already Asia/Manila). App: `serverNow()` read in Asia/Manila, never the phone's clock or zone.

Worked examples, today = 16 Dec 2026 (Manila):

| Birth month | Reaches 11 | Reaches 13 | Band today | Sign-up |
| :- | :- | :- | :- | :- |
| Nov 2015 | 1 Dec 2026 | 1 Dec 2028 | eleven_to_twelve | needs guardian tick |
| Dec 2015 | 1 Jan 2027 | 1 Jan 2029 | under_11 | refused |
| Nov 2013 | 1 Dec 2024 | 1 Dec 2026 | thirteen_plus | no tick |
| Dec 2013 | 1 Jan 2025 | 1 Jan 2027 | eleven_to_twelve | needs guardian tick; `/me` flips to `false` on 1 Jan 2027 |

Boundary: born Nov 2015 is refused at 30 Nov 2026 23:59 Manila and accepted at 1 Dec 2026 00:00 Manila (= 30 Nov 16:00 UTC).

Legacy accounts (no birth month stored): `is_under_13 = false` when `age_confirmed_at` is set (they said 16+); `true` when neither is set (unknown age gets the safe ads). Nobody is re-asked.

## Scope

**In**
- API: 4 nullable columns; birth month/year on register and on the three account-creating social endpoints; two new error codes; `is_under_13` on the user payload; admin "age confirmed" date falls back to the new timestamp.
- App: one age dialog (month, year, conditional guardian tick, refusal) replacing the 16+ box and dialog; child-directed ad configuration per account; parent gate and "not real money" note on Buy points; mock server; FAQ, What's New, error copy.
- Landing: Reviewer privacy, terms and delete-account page text.

**Out (deferred)**
- Parent email, verifiable parental consent, parent dashboard.
- Re-asking existing accounts; editing the birth month after sign-up (support email only).
- Keeping an under-11 refusal on the phone for longer than 24 hours (OQ2).
- Showing birth month or under-13 in gradely-reviewer-admin (the existing "age confirmed" date keeps working via the fallback).
- Apple Declared Age Range API.
- Dropping `users.age_confirmed_at` (contract step, later, once no reader is left).
- Store forms and age ratings (release gate G1, legal-compliance; not a build task here).

## Acceptance criteria

Email sign-up
- [ ] AC1 Given the Create account tab, when I tap Create account with valid email and password, then the age dialog opens with Month and Year empty and Continue disabled until both are picked. No age control remains on the tab itself.
- [ ] AC2 Given I pick a month/year in the `eleven_to_twelve` band, then the "My parent or guardian agrees" tick appears, unticked; Continue stays disabled until it is ticked. Changing to a `thirteen_plus` month/year hides and clears it.
- [ ] AC3 Given a `thirteen_plus` month/year, when I tap Continue, then the account is made (201) and the server stores `birth_year`, `birth_month`, `age_given_at`, and `guardian_agreed_at` = null.
- [ ] AC4 Given an `eleven_to_twelve` month/year with the tick, then `guardian_agreed_at` = `age_given_at` (server time).
- [ ] AC5 Given an `under_11` month/year, when I tap Continue, then a refusal shows ("for ages 11 and up"), no request makes an account, the dialog's fields are cleared, and for 24 hours on this phone (decision 7: kept across restarts) Create account, Google and Apple show the same refusal without opening the age dialog.
- [ ] AC6 A future month/year cannot be picked (Year list stops at the current Manila year; months after the current Manila month are not offered for that year). The server also refuses it (`validation_failed` on `birth_month`).
- [ ] AC7 A double tap on Continue sends one request (button busy while working).
- [ ] AC8 Offline on Continue: the offline message shows, the dialog keeps its values, nothing is created.

Google / Apple (iPhone) / Apple web (Android)
- [ ] AC9 A sign-in for an existing or linkable account never shows the age dialog and stores nothing new.
- [ ] AC10 Given a first sign-in, when the server answers `age_confirmation_required`, then the age dialog opens; Continue resends the same credential (Apple web: the same unspent handoff) with the age fields; AC2–AC5 apply. Cancel ends the sign-in with nothing created.
- [ ] AC11 `age_too_young` from the server (e.g. phone and server disagree at a month boundary) shows the AC5 refusal; `guardian_agreement_required` shows the tick (AC2) and keeps the dialog open.
- [ ] AC12 Apple web on Android no longer writes any age value into the pending SecureStore record.

Account and ads
- [ ] AC13 Every user payload (`/me`, auth sessions, `PATCH /me`) has `is_under_13` per the age rule and the legacy rule.
- [ ] AC14 Given `is_under_13: true`, or the account not yet loaded from the server, when an ad is requested, then the SDK request configuration is `tagForChildDirectedTreatment: true`, `tagForUnderAgeOfConsent: true`, max rating G (Android) / PG (iOS), personalization disabled, and the UMP request carries under-age-of-consent where the library supports it.
- [ ] AC15 Given `is_under_13: false`, then the configuration is exactly today's (false/false, G Android / T iOS). Switching accounts (hand-over) or turning 13 changes the configuration before the next ad request, without an app restart.
- [ ] AC16 Ad points, sending and receiving behave exactly as today for every age.

Buying
- [ ] AC17 Given `is_under_13: true` (or not yet known), when I open Buy points, then an "Ask a parent before you buy" screen shows first, on every visit; "Continue" reveals the packs, "Not now" goes back. Nothing is stored.
- [ ] AC18 Every user sees the "Points are not real money" line on the Buy points screen above the Buy button before any purchase starts.

Deletion, copy, legal
- [ ] AC19 `DELETE /v1/me` removes the row, so `birth_year`, `birth_month`, `age_given_at`, `guardian_agreed_at` are gone (test asserts no row remains).
- [ ] AC20 `grep -rniE "16 or older|16 and up|aged 16|under 16|16\+"` over the three projects' source (excluding tests' historical fixtures and the 13 Dec migration's comment) returns nothing user-facing.
- [ ] AC21 The landing Reviewer privacy, terms and delete-account pages carry the new age section, list "your birth month and year, when you gave them, and for ages 11–12 when your parent or guardian agreed" where the 16+ confirmation was, and a new page date.

Accessibility: the dialog's pickers and tick have labels, 44 pt targets, and the refusal is announced (WCAG 2.2 AA).

## Data model (database-architect)

Migration `2026_12_16_000001_add_declared_age_to_users_table` (additive, reversible, no backfill, MySQL 8 `ALGORITHM=INSTANT`; no lock, no data change):

| Column | Type | Null | Default | Meaning |
| :- | :- | :- | :- | :- |
| `birth_year` | SMALLINT UNSIGNED | yes | NULL | Year given at sign-up |
| `birth_month` | TINYINT UNSIGNED | yes | NULL | 1–12 |
| `age_given_at` | TIMESTAMP | yes | NULL | Server time the month/year was given (UTC, as other timestamps) |
| `guardian_agreed_at` | TIMESTAMP | yes | NULL | Server time of the tick; set only for the `eleven_to_twelve` band |

- No index: never queried, only read with the user row.
- Placed right after `age_confirmed_at`. Laravel 12 sends one ALTER per column, so the add is four INSTANT ALTERs (four InnoDB row versions of the 64 allowed per table); `DeclaredAgeMigrationMySqlTest` proves each is accepted with `ALGORITHM=INSTANT`.
- `age_confirmed_at` stays, untouched; new accounts leave it NULL.
- `down()` drops the four columns.
- Both birth columns are NULL or both set (enforced in the service; no CHECK constraint, to match the project's style).
- Factory: default state = a `thirteen_plus` birth month + `age_given_at`; add `underThirteen()` and `legacyConfirmed()` states.

## API contract (backend-laravel)

Base `/v1`. Error shape and `validation_failed` are as today. Two new `ApiErrorCode` cases, both 422, nothing written:
- `age_too_young`: "Gradely Reviewer is for ages 11 and up." (final words from T3)
- `guardian_agreement_required`: "Ask your parent or guardian, then tick the box to go on."

`age_confirmation_required` keeps its code (public contract; never rename); its meaning becomes "this sign-in would make an account: send birth_year and birth_month". New message from T3.

Shared age fields (all four endpoints):

| Field | Type | Rule |
| :- | :- | :- |
| `birth_year` | integer | `current Manila year − 120` … `current Manila year`; required together with `birth_month` |
| `birth_month` | integer | 1–12; month/year not after the current Manila month |
| `guardian_agreed` | boolean | optional; required to be `true` only when the band is `eleven_to_twelve` |

- **`POST /auth/register`**: `birth_year`, `birth_month` **required**; `age_confirmed` no longer validated or read. Then: band `under_11` → `age_too_young`; `eleven_to_twelve` without `guardian_agreed: true` → `guardian_agreement_required`; else 201 as now.
- **`POST /auth/social/google`**, **`POST /auth/social/apple`**, **`POST /auth/social/apple/web/complete`**: age fields optional. Linked or linkable account → fields ignored. New account: no fields → `age_confirmation_required`; then the same two refusals as register. Apple web keeps the handoff unspent on all three refusals for the rightful caller (existing behaviour, extended).
- **User payload** (`UserResource`, so `/me`, auth sessions, `PATCH /me`): add `is_under_13: boolean` (never null). Additive.
- **Admin** `AdminAccountDetailsResource.ageConfirmedAt` = `age_confirmed_at ?? age_given_at` (key unchanged; no admin app change). Birth month/year never leave the API.

Laravel layers:
- `App\DataTransferObjects\DeclaredAgeData` (readonly: `int $birthYear`, `int $birthMonth`, `bool $isGuardianAgreed`).
- `App\Enums\AgeBand` (`UnderEleven`, `ElevenToTwelve`, `ThirteenPlus`).
- `App\Support\DeclaredAgeRule` (pure: `bandOn(int $year, int $month, CarbonImmutable $today): AgeBand`, `isUnderThirteen(?int $year, ?int $month, bool $hasLegacyConfirmation, CarbonImmutable $today): bool`), unit-tested with the worked-example table and the boundary.
- `App\Services\DeclaredAgeService::ensureMayCreateAccount(?DeclaredAgeData): AgeBand` throws the three refusals; called by `AuthService::register`, `SocialAuthService::createAccount` and `AppleWebSignInService` (rename `ensureAgeConfirmedForNewAccount` → `ensureAgeGivenForNewAccount`).
- Form Requests expose `declaredAge(): ?DeclaredAgeData`; `NewAccountData`, `AppleSignInData`, `AppleWebSignInCompleteData` carry `?DeclaredAgeData` instead of `bool $isAgeConfirmed`.
- `UserRepositoryInterface::create(string $email, ?string $password, string $firstName, string $lastName, DeclaredAgeData $declaredAge, AgeBand $band, CarbonImmutable $givenAt): User` writes the four columns (`guardian_agreed_at` only for `ElevenToTwelve`).
- `UserResource` reads `is_under_13` through `DeclaredAgeRule` (no query).

## App interfaces (mobile-react-native)

```ts
// src/api/auth.ts
export type DeclaredAge = { birthYear: number; birthMonth: number; isGuardianAgreed: boolean };
export type Registration = { email: string; password: string; declaredAge: DeclaredAge };
// AccountUser gains: isUnder13?: boolean   (absent from an older server → treated as true by ads and Buy)
// signInWithGoogle(idToken, declaredAge?: DeclaredAge); signInWithApple({..., declaredAge?}); redeemAppleWebHandoff({..., declaredAge?})
// body: birth_year, birth_month, guardian_agreed (only when declaredAge is given)

// src/api/errors.ts ApiErrorCode union gains 'age_too_young' | 'guardian_agreement_required'

// src/features/account/declaredAgeBand.ts (pure, Vitest with the worked-example table)
export type AgeBand = 'under_11' | 'eleven_to_twelve' | 'thirteen_plus';
export function bandOn(birthYear: number, birthMonth: number, nowMs: number): AgeBand; // Manila calendar

// src/features/points/ads/adRequestConfiguration.ts
export function buildAdRequestConfiguration(platform: 'android' | 'ios', isUnder13: boolean): AdRequestConfiguration;
// AdContentRating = 'G' | 'PG' | 'T'; tags typed boolean
```

- Replace `AgeCheckbox`, `AgeConfirmationDialog`, `useAgeBox` with `DeclareAgeDialog` (Month and Year via the shared `ComboBox`, the guardian tick drawn like today's `AgeCheckbox`, the refusal state; split into child components if over ~200 lines) and `useDeclaredAge`. Same Modal/card look as `AgeConfirmationDialog` (gradely-app components only).
- The under-11 block is kept on the phone for 24 hours: one SecureStore key (`reviewer.underAgeRefusal`) holding only the refusal time (server clock), no birth date; see the 16 Dec decision below.
- Ads: `useRewardedAd` passes `isUnder13` from `AccountProvider`'s server account (`undefined` → `true`); `adMobAdsGateway` applies the configuration before the first `initialize` and again before a load whenever it differs from the last applied one.
- Buy: an `AskParentBeforeBuying` component rendered by `app/points/buy.tsx` before the packs when under 13 or unknown; a `PointsNotMoneyNote` (`InfoNote`) above `BuyPointsFooter` for everyone.
- No new `src/db` file or migration, and no new stored key except `reviewer.underAgeRefusal` in SecureStore (decision 7: the refusal time only).

## Risks

| # | Risk | Mitigation (default) |
| :- | :- | :- |
| R1 | Old internal-testing builds keep sending `age_confirmed`, so sign-up fails after the API deploy | Deploy API and publish both OTAs in one session (Ed's call); internal testers only, prod data disposable. |
| R2 | Including under-13 puts the app in Play's Families policy and changes Apple's age rating | Release gate G1 below; no store build or listing change until legal-compliance redoes the forms. |
| R3 | Children's personal data (DPA, NPC Sept 2026 advisory) | Month + year only, no day; guardian tick timestamp only; erased on deletion; legal text reviewed (OQ1). |
| R4 | A child-directed flag is lost when accounts switch on one phone | Configuration re-applied before every load when it changes (AC15), unit-tested. |
| R5 | Phone and server disagree at a month boundary | App uses `serverNow()`; server is final and its refusals drive the dialog (AC11). |
| R6 | Lower ad revenue from child-directed G/PG ads | Accepted by Ed; finance not involved (no price or points change). |

**Release gate G1 (legal-compliance, before any Reviewer store build or listing change, not before the OTA):** Play target audience adds 9–12 and 13–15 (Families policy: AdMob is a self-certified Families SDK, AD_ID stays blocked, neutral age screen in place), Data safety "Other info (16+ age confirmation)" row → birth month/year, App Store age-rating override from 16+ (see OQ3), App Privacy rows, and update both notes files.

## Tasks

| ID | Owner | Area | Done when |
| :- | :- | :- | :- |
| T1 | database-architect | api: migration + `UserFactory` states | Migration up/down pass on the MySQL test DB; a schema test asserts the four nullable columns and INSTANT-safe add. |
| T2 | backend-laravel | api: DTO, enum, `DeclaredAgeRule`, `DeclaredAgeService`, 4 Form Requests, `AuthService`, `SocialAuthService`, `AppleWebSignInService`, repository `create`, `UserResource`, admin fallback, `ApiErrorCode`, messages | `AgeConfirmationTest` rewritten to cover AC3–AC6, AC9–AC11, AC13, AC19 on all four endpoints, rule unit tests cover the table and boundary, a test asserts no `16` in API messages; `php artisan test` green in the container. |
| T3 | copywriter | strings for: age dialog, tick, refusal, 3 API messages, Ask-a-parent screen, not-real-money line, FAQ entry, What's New line (replaces the 16+ line), legal page sections (privacy "On your account", deletion lines, "Your age…" section, terms audience/eligibility, ads line, delete-account page) | A copy file `docs/specs/reviewer-age-11-plus-copy.md` with every string keyed to its file; no "16"; matches Ed's decisions 1–6. |
| T4 | mobile-react-native | app: `api/auth.ts`, `api/errors.ts`, `declaredAgeBand.ts`, `DeclareAgeDialog` + `useDeclaredAge`, `useAuthForm`, `actions.ts`, `describeAccountError.ts`, `appleWeb/*`, `mockServer.ts`; delete the 16+ components and their tests | AC1–AC12 pass against the mock server; Vitest for the band table, the hook and the mock; typecheck, lint, test green. |
| T5 | mobile-react-native | app: `adRequestConfiguration`, `adMobAdsGateway`, `useRewardedAd`, `buy.tsx` + two components, FAQ, What's New | AC14–AC18 pass; a unit test holds the exact configuration object for (android/ios × under13/13+/unknown) and the re-apply on change; typecheck, lint, test green. |
| T6 | frontend-react | landing: `lib/reviewerLegalContent.ts` (+ its test), page dates | AC20–AC21 for the landing; `reviewerLegalContent.test.ts` updated and green; build passes. |
| T7 | qa-tester | test plan + device script | `docs/specs/reviewer-age-11-plus-qa.md` maps every AC to a case, including the month-end boundary, hand-over between an under-13 and a 13+ account, Apple web on Android, and checking the AdMob request flags on a device. |

Order and parallel groups:
- **Group A (parallel):** T1, T3, T7 (plan only).
- **Group B:** T2 (after T1; uses T3's messages, placeholders allowed until then).
- **Group C (parallel, after T3; T4/T5 build on the mock, then check against T2):** T4 → T5 (same owner, in order), T6.
- Then the standard flow: code-reviewer, test-runner, T7's device run, then G1 before any store build.

## Open questions (defaults taken unless Ed says otherwise)

1. Should legal-compliance review T3's legal-page text before T6 ships? **Default: yes, one review pass; it does not block T1, T2, T4, T5.**
2. Should an under-11 refusal survive an app restart (true neutral-age-screen practice)? **Decided by Ed, 16 Dec: yes, for 24 hours** (was: in-memory for the app session only).
3. App Store age rating: Apple's bands are 4+, 9+, 13+, 16+, 18+, and the rating must not be below the terms' minimum age. **Default: override to 13+** (the lowest band at or above 11; on an 11–12 iPhone with Screen Time limits, a parent has to allow the app, which fits the parent role). Final answer belongs to legal-compliance in G1.
4. The 13 Dec What's New line "Sign-up asks you to confirm that you are 16 or older": **Default: replace it** (only internal testers ever saw it), not keep it as history.

## Progress log

- [tech-lead] spec written
- [copywriter] T3 done: all strings in `reviewer-age-11-plus-copy.md`; voice guide updated; legal wording flagged for legal-compliance (section 10). Builders: AC20's grep misses "at least 16" and "16 or 17" (landing lines 435, 439, 442, 498, 499, 786); the copy file replaces them all.
- [qa-tester] T7 plan written: `reviewer-age-11-plus-qa.md`. All 21 ACs are mapped to API/App/Landing cases plus a 14-step device script (iOS sim + Android). Open for tech-lead: Q1 (does the under-11 block stop Log-in sign-ins?), Q2 (when the app learns about turning 13), Q3 (fail closed if the ad config does not apply), Q4, Q5 (deploy the API before the OTAs). Test files come after T2/T4/T5/T6 land.
- [frontend-react] T6 done: landing `lib/reviewerLegalContent.ts` (copy §8 verbatim, all three page dates 16/12/2026, header comment; no 16+ wording left, incl. lines 435/439/442/498/499/786) + test renamed and updated; vitest 717 pass, tsc and lint clean; `next build` not run.

- [legal-compliance] OQ1 legal-page review done: 5 wording fixes in `reviewerLegalContent.ts` (under-13 ad rating, legacy line undated, refusal wording, "day you were born", Apple Account); §10 answered; tick-only parental agreement left for the lawyer. Tests not run (no shell).

## Orchestrator decisions on QA questions (16 Dec)
- Q1: the under-11 refusal applies only when an account is created. Existing accounts sign in with Google/Apple as normal.
- Q2: the app learns a user turned 13 on the next `/me` read. No timer.
- Q3: if the child ad configuration fails to apply, fail closed: request no ad.
- Q5: deploy the API first, then both OTAs, in the same session (only when Ed says so).

- ASC age rating set to 13+ override (Ed, 16 Dec); answers G1 for App Store done.
- [database-architect] T1 done


## Ed decision (16 Dec): names in transfers unchanged
- Senders keep seeing first name + last initial for every recipient, including 11–12. No change to transfers. (An earlier "hide under-13 names" note was a misread and is withdrawn.)
- [mobile-react-native] T4, T5 done: app builds against the contract and the mock server; typecheck, lint (0 errors) and 408 test files / 4026 tests green. Not device-tested. Under-13 name hiding was held and not built (Ed: transfers unchanged). Check on device: age dialog on iOS/Android incl. nested pickers and large text, Apple web handoff after a refusal, AdMob request flags, Buy gate.
- [backend-laravel] T2 done: birth month/year + guardian tick on register, Google, Apple, Apple web; age_too_young / guardian_agreement_required; is_under_13 on the user payload; admin ageConfirmedAt falls back to age_given_at. Under-13 name hiding not built (Ed: transfers unchanged). Full suite 1599 passed in the container, Pint clean.

- [orchestrator 16 Dec] Ed: "continue the QA". qa-tester running: write the missing tests from the T7 plan against the T1–T6 diffs. Then code-reviewer → test-runner → device script → (Ed's go) API deploy, then both OTAs.
- [orchestrator 16 Dec] Play Console Store settings + Main store listing: no browser tools connected this session. copywriter → gradely-assets/store-listing/reviewer-google-play.md; graphic-artist → gradely-assets/reviewer-store/. Enter in Play once Claude in Chrome is connected (or Ed pastes).
- [qa-tester 16 Dec] QA tests finished: API DeclaredAgeQaTest (+6), app declaredAgeQa.test.ts (14) + buyScreenAgeGate.test.ts (8), landing reviewerLegalContent.test.ts (+1). All plan cases automated except device rows D1–D14. 1 finding: JSON boolean birth_month=true accepted as January (ValidatesDeclaredAge.php:32), 2 failing tests kept for backend-laravel.
- [backend-laravel 16 Dec] QA fix done: boolean birth_month/birth_year now 422 validation_failed (`numeric` before `integer`; numeric strings still accepted); age guard returns AcceptedDeclaredAgeData so create() never takes a nullable age. Full suite 1639 passed in the container, Pint clean.
- [legal-compliance 16 Dec] G1 App Store App Privacy answers drafted (gradely-assets/reviewer/store-listing/app-privacy.md); Device ID tracking = No (orchestrator default, same as teacher app; lawyer item open).
- [legal-compliance 16 Dec] G1 Play half drafted (play-target-audience-and-data-safety.md): ages 9–12, 13–15, 16–17, 18+; Families checks pass on code; Data safety age row = birth month/year + guardian time. Open: Play Console entry (Ed/browser), refusal persistence (OQ2, needs Ed OK), names in transfers for 11–12 (lawyer), deprecated Android child tags (next native build). Orchestrator: ad bonus is ON in prod (config default true, no env override), not off as the draft says — Families gap 8 needs Ed's call.
- [mobile-react-native] under-11 refusal kept 24 h on the phone done (useUnderAgeRefusal, underAgeBlock.ts); typecheck, lint, 413 test files / 4075 tests, check:ui green; not device-tested
- [legal-compliance] decision 7 wording done: privacy age section (copy §8.6 item 2) now discloses the on-phone refusal time (24 h, never sent, iPhone may keep it after removal); goal line, copy §8.2/§8.6 synced to the live text; store forms unchanged (on-device only). Vitest not run (no shell); no test asserts the changed sentence.
