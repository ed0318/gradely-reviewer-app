# Reviewer: adults only (18+), age gate removed

Status: **Ed's decision 21 Dec 2026; spec written, not yet built.** Owner: tech-lead.
Supersedes: `reviewer-age-11-plus.md` (and its `-copy`, `-qa` files), which stay as history.
Repos: `gradely-reviewer-api` (Laravel 12), `gradely-reviewer-app` (Expo), `gradely-reviewer-admin` (Expo, internal Android APK), `gradely-landing` (Next.js, Reviewer pages only).
Clients: mobile (iOS + Android) and the admin APK. Sign-up already needs the internet; nothing offline changes; nothing new is stored on the phone.
Ships as: API deploy with a prod wipe + rebuild, then a JS-only OTA for both platforms (no `app.json`, native or package change), an admin APK and a landing deploy. All on Ed's go only.

Read for this spec (the closest existing work, per layer):
- api: `app/Http/Requests/Concerns/ValidatesDeclaredAge.php`, `app/Services/DeclaredAgeService.php`, `app/Support/DeclaredAgeRule.php`, `app/Http/Resources/UserResource.php`, `app/Http/Resources/Admin/AdminAccountDetailsResource.php`, `app/Repositories/Eloquent/EloquentUserRepository.php` (`create`, `findAccountDetailsByPublicId`), `database/migrations/2026_12_19_000001_create_users_table.php`, `database/factories/UserFactory.php`, `database/seeders/ReviewerDemoSeeder.php`, `tests/Feature/ReviewerSchemaMySqlTest.php`.
- app: `app/(auth)/sign-in.tsx`, `src/features/account/hooks/useAuthForm.ts`, `src/features/account/components/LegalNote.tsx` (pattern for the new line), `src/features/points/ads/adRequestConfiguration.ts`, `app/points/buy.tsx`.
- admin: `src/components/users/NewAccountForm.tsx`, `src/accounts/newAccountDraft.ts`, `src/components/account/AccountPlaceCard.tsx`.
- landing: `lib/reviewerLegalContent.ts` (+ test), `lib/reviewerContent.ts`.

---

## Goal

**Who and why.** Gradely Reviewer is for adults: parents who use it to review with their children, and adult reviewees (college, board and licensure exams). Removing the age gate makes sign-up one step shorter and removes child-data handling (birth month/year, guardian tick, child-directed ad paths) the product no longer needs.

**Observable outcome.**
- Create account and a first Google/Apple sign-in make an account with no age dialog; the sign-up screen shows "By signing up, you confirm you're 18 or older and agree to the Terms and Privacy Policy." (final words from T3/T5).
- The API stores no birth month, birth year, age time or guardian time, and accepts and returns none.
- The admin shows and asks for no age.
- The landing Reviewer privacy, terms and delete-account pages say 18 or older and no longer describe birth data, guardian ticks, under-13 ads or the under-11 refusal.
- `grep -rniE "birth_?(year|month)|birthYear|birthMonth|guardian|under ?11|under ?13|isUnder13|is_under_13|age_too_young|declaredAge|DeclaredAge|AgeBand|underAge|AskParent"` over the four projects' source returns only the allowed hits listed in AC22.

**How a failure is noticed.** API feature tests (T2) and app/admin/landing Vitest suites (T6–T8) fail on any regression; QA's device script (T9) checks sign-up on iOS and Android.

## Ed's decisions (21 Dec, final)

1. Reviewer becomes 18+. Parents (reviewing their children) and adult reviewees are the users; children do not use it day to day.
2. Remove the sign-up birth month + year and everything built for under-18s: the 11–12 guardian tick, "Ask a parent before you buy", the under-11 24 h refusal, under-13 child-directed ad request code, and any age-based rule on points or names.
3. No 18+ checkbox and no new field. One line under the sign-up button: "By signing up, you confirm you're 18 or older and agree to the Terms and Privacy Policy." (copywriter may polish; senior-lawyer confirms it is enough).
4. Out of scope, Ed updates later: AdMob console settings, Play target audience / Data safety, App Store age rating (see Release reminders).
5. Migrations are fresh creates until launch: edit `create_users_table`; prod is disposable (wipe + rebuild). Existing birth data goes with the wipe.

## Tech-lead decisions (defaults taken; Ed can overrule)

- D1 **`is_under_13` stays in the user payload as a constant `false`** (deprecated, no column, no rule). Old builds (the iOS 1.0 (16) in review, internal-testing Play builds, any phone that has not taken the OTA) read a missing field as `true` and would show child ads plus "Ask a parent" to adults. Sending `false` makes every old build behave as an adult build at once. It is removed when the minimum app version passes the builds that read it. See OQ1.
- D2 **The ad request configuration becomes one fixed object**, today's 13+ one: `tagForChildDirectedTreatment: false`, `tagForUnderAgeOfConsent: false`, max rating G on Android and iOS (iOS was T; changed by T5, Q-L3). Non-personalised ads and the AD_ID block stay for everyone. They were never age-based, and turning on personalised ads needs a native build, a consent flow and new store forms. See OQ2. *(21 Dec, B1: `publisherPrivacyPersonalizationState: 'disabled'` was removed from the object. react-native-google-mobile-ads 17.5.0 drops it in `validateAdRequestConfiguration` and neither native half reads it, so it never reached the SDK. Non-personalised ads rest on `requestNonPersonalizedAdsOnly: true` on every request, held by `adRequestReachesNative.test.ts`.)*
- D3 **"Points are not real money" (`PointsNotMoneyNote`) stays.** It was always shown to everyone and is a consumer-protection line, not an age rule.
- D4 **The 16+ legacy column `age_confirmed_at` goes too.** After the wipe no account can hold it, and it is age data.
- D5 **Point names are unchanged.** Transfers show first name + last initial for every user. That rule was never age-based (Ed, 16 Dec), so there is nothing to remove. Checked in `mockTransfers.ts` and the API transfer code.
- D6 **No cleanup code for the `reviewer.underAgeRefusal` SecureStore key** on testers' phones. It holds a timestamp only and is never read again. Only internal testers had it, and a one-shot delete would be dead code after launch.
- D7 **What's New:** the age lines in the existing 1.0 entry are rewritten, not kept as history. Only testers saw them, which follows the 16 Dec precedent.
- D8 **Not split into phases**, although there are 11 tasks: 8 build tasks plus the standard QA/review/test gate. The legal pages must match the app on release day, so the parts ship together.

## Removal list (what goes, per project)

### gradely-reviewer-api
- Delete: `app/Enums/AgeBand.php`, `app/Support/DeclaredAgeRule.php`, `app/Services/DeclaredAgeService.php`, `app/DataTransferObjects/DeclaredAgeData.php`, `app/DataTransferObjects/AcceptedDeclaredAgeData.php`, `app/Http/Requests/Concerns/ValidatesDeclaredAge.php`, `app/Rules/BirthMonthNotInFuture.php`.
- `ApiErrorCode`: remove `AgeConfirmationRequired`, `AgeTooYoung`, `GuardianAgreementRequired`. The server stops sending them, and clients only switch on codes they receive.
- Requests: drop `declaredAgeRules`/`declaredAgeMessages`/`declaredAge()` from `RegisterRequest`, `GoogleSignInRequest`, `AppleSignInRequest`, `CompleteAppleWebSignInRequest`, `Admin/CreateAccountByOperatorRequest`.
- DTOs: remove `declaredAge` from `NewAccountData`, `AppleSignInData`, `AppleWebSignInCompleteData`.
- Services: `AuthService::register` / `registerPendingVerification` / `createAccount`, `SocialAuthService` (`signIn`, `signInWithIdentity`, `resolveAccount`, `createAccount`), `AppleWebSignInService` (the pre-check that kept the handoff unspent on an age refusal, around line 229–241), `AdminAccountService` (`insertAccount`) lose the age argument and the `DeclaredAgeService` dependency.
- Repository: `UserRepositoryInterface::create(string $email, ?string $password, string $firstName, string $lastName): User`, with no age parameters. `findAccountDetailsByPublicId` stops selecting the five columns.
- `User` model: remove the five casts and their docblock lines.
- `UserResource`: `is_under_13` becomes the literal `false` (D1), with a one-line comment naming this spec. No `DeclaredAgeRule` import.
- `AdminAccountDetailsResource`: remove `ageConfirmedAt`, `birthYear`, `birthMonth`, `ageGivenAt`, `guardianAgreedAt`.
- `ReviewerDemoSeeder`: no age constants or args.
- Comments elsewhere that describe the age rule (e.g. `SocialAuthController`, `SocialAuthService` class doc) are corrected.

### gradely-reviewer-api database (fresh create)
- `2026_12_19_000001_create_users_table.php`: delete `age_confirmed_at`, `birth_year`, `birth_month`, `age_given_at`, `guardian_agreed_at` and their comments. No new column.
- `UserFactory`: drop the birth defaults and the `underThirteen()` and `legacyConfirmed()` states, plus the birth helper (lines ~134–140).

### gradely-reviewer-app (do NOT touch `src/features/templates/**` or `src/features/preferences/**`, which another agent is editing for the grade filter)
- Delete: `src/features/account/{birthMonthOptions,declaredAgeBand,underAgeBlock}.ts`, `src/features/account/components/{DeclareAgeDialog,DeclareAgeFields,GuardianTick,UnderAgeRefusal}.tsx`, `src/features/account/hooks/{ageSignInErrors,useAgeDialogFlow,useDeclaredAge,useUnderAgeRefusal}.ts`, `src/api/mock/mockDeclaredAge.ts`, `src/features/points/components/AskParentBeforeBuying.tsx`, and their tests (`ageWords`, `declaredAgeBand`, `declaredAgeQa`, `useAuthFormAge`, `useDeclaredAge`, `useUnderAgeRefusal`, `appleWebAgeConfirmation`, `mockDeclaredAge`, `ageAwareAdsAndBuying`, `buyScreenAgeGate`, `adMobAdsGatewayAudience`; drop age cases from the others).
- Edit: `app/(auth)/sign-in.tsx` (no dialog; new line), `useAuthForm.ts` (Create account submits straight to `createAccount({ email, password })`; Google/Apple/Apple web go straight through), `useNativeSignIn.ts` (no `age_confirmation_required` catch, no `isRefusedBeforeSheet`), `useSignInRunner.ts` (no `handleAgeFailure`), `actions.ts`, `appleWeb/appleWebSignIn.ts` + `useAppleWebSignIn.ts` (no `ageConfirmationRequired`/`ageRefused` results, no `confirmAge`, and drop held-handoff code only if age was its sole caller), `describeAccountError.ts` (no age codes or `GUARDIAN_AGREEMENT_REQUIRED`), `src/api/auth.ts` (`DeclaredAge` type gone, `Registration = { email; password }`, no age body fields, `isUnder13` removed from `AccountUser` and the payload mapping), `src/api/errors.ts` (three codes out of the union), `src/api/mock/{mockServer,mockUserPayload}.ts` (no birth on mock users; payload sends `is_under_13: false` to mirror D1), `app/points/buy.tsx` (no parent gate; `PointsNotMoneyNote` stays).
- Ads: `adRequestConfiguration.ts` exports one frozen `AD_REQUEST_CONFIGURATION` per platform, or `buildAdRequestConfiguration(platform)` with no age argument. `adsGateway.ts` drops `AdAudience`. `adMobAdsGateway.ts` applies the configuration once before `initialize` and drops `consentGivenForUnder13` and the re-apply-on-change logic. `gatherConsent` is called with `tagForUnderAgeOfConsent: false`, or the option is left out if that is the library default (builder states which). `rewardedAdFlow.ts` drops `isUnder13`, `useRewardedAd.ts` drops the box field, and the dummy gateway follows.
- Copy: `faqEntries.ts` (remove "Why does the app ask for my birth month and year?" and "What is different if I am under 13?", rewrite "Who can use…", and take birth month/year out of the "what we keep" and "delete" answers), `whatsNew/releases.ts` lines ~30–31 (D7).

### gradely-reviewer-admin (Expo app, so the owner is mobile-react-native)
- Delete: `src/components/users/BirthMonthYearFields.tsx`, `src/accounts/declaredAgeBand.ts` (+ tests).
- Edit: `NewAccountForm.tsx` (no age fields; one static note, words from T3), `newAccountDraft.ts` (no birth/guardian draft fields, `canSubmitDraft` without the band, no age keys in the request or error map, no `guardian_agreement_required` branch), `state/useAccountCreation.ts` (no `age` field group), `src/api/accounts.ts` (remove `ageConfirmedAt`, `birthYear`, `birthMonth`, `ageGivenAt`, `guardianAgreedAt` from details and `birth_year`, `birth_month`, `guardian_agreed` from the create body), `AccountPlaceCard.tsx` (remove the age, born and guardian rows), `src/copy/newAccount.ts` (remove the age strings).

### gradely-landing (Reviewer only; teacher `lib/content.ts` is untouched except the Reviewer cross-promo, if T3 changes it)
- `lib/reviewerLegalContent.ts`: privacy, terms and delete-account text per T4/T5. That covers the "Your age, and if you are under 18" section, the account-data and deletion lists, the retention line, the operator-made-account paragraph, the eligibility clause, the minors clause, the guardian deletion line on the delete-account page, and the header change-log comment. The three `*_LAST_UPDATED` dates move to the release day.
- `lib/reviewerContent.ts`: line ~64 ("birth month and year" in the privacy lead), line ~187 ("If you're under 18, ask a parent…"), and audience lines ~41, ~67, ~217–218 per T3.
- Tests: `lib/reviewerLegalContent.test.ts` (age assertions replaced with 18+ assertions), `app/reviewer/reviewerPagesClaims.test.tsx` if it asserts any removed line, and `app/reviewer/reviewerFaqJsonLd.ts` if it carries the FAQ text.

## Scope

**In:** everything in the removal list, the new sign-up line, the copy that names who the app is for (parents and adult reviewees), the landing legal rewrite, and tests.

**Out (deferred):**
- AdMob console, Play target audience / Data safety, App Store age rating, store listing text (Release reminders).
- Personalised ads for adults (OQ2).
- Any 18+ checkbox, stored acceptance time or terms version. The account's `created_at` is the record of acceptance (T5 confirms).
- Re-asking or notifying existing accounts (the prod wipe removes them).
- The template content itself, including Grade 1–3 (another agent's work; T5 only advises).
- gradely-app (teacher), apart from noting any Reviewer cross-promo in Release reminders.

## Acceptance criteria

Sign-up (app)
- [ ] AC1 Given the Create account tab with a valid email and passwords, when I tap Create account, then the request is sent at once with no dialog, and the body holds only `email`, `password` (and names if sent today), with no `birth_year`, `birth_month` or `guardian_agreed`. The code screen opens as today.
- [ ] AC2 Given the Create account tab, then the line "By signing up, you confirm you're 18 or older and agree to the Terms and Privacy Policy." (T3/T5 final words) sits directly under the Create account button, and "Terms" and "Privacy Policy" open `TERMS_URL` and `PRIVACY_URL`. The bottom `LegalNote` is not shown a second time on that tab.
- [ ] AC3 Given the Log in tab, then the bottom legal note carries the 18+ confirmation too (T3 wording, e.g. "By continuing, you confirm you're 18 or older…"), because a first Google/Apple sign-in from Log in also makes an account.
- [ ] AC4 Given a first Google, Apple (iPhone) or Apple web (Android) sign-in, then the account is made and the session starts with no age dialog and no second request.
- [ ] AC5 An existing account's Google/Apple/email sign-in behaves exactly as today.
- [ ] AC6 Double tap on Create account sends one request; offline shows today's offline message and creates nothing (unchanged behaviour, retested because the flow changed).
- [ ] AC7 No screen, dialog, FAQ entry or What's New line mentions birth month/year, a parent or guardian tick, "ages 11", "under 13" or "ask a parent before you buy". Opening the app on a phone that holds the old `reviewer.underAgeRefusal` key does not block sign-up.
- [ ] AC8 The sign-up line meets WCAG 2.2 AA: 4.5:1 contrast, links reachable by screen reader with role link, and readable at the largest text size without clipping.

API
- [ ] AC9 `POST /v1/auth/register` with `{email, password}` returns 201 `needs_verification` as today. The same body plus `birth_year`, `birth_month` and `guardian_agreed` (an old build) also returns 201, and nothing age-related is stored, because the extra keys are ignored.
- [ ] AC10 `POST /v1/auth/social/google`, `/social/apple`, `/social/apple/web/complete` for a new identity make the account and return the session, never 422 `age_confirmation_required`. Age keys sent by an old build are ignored.
- [ ] AC11 Every user payload (`GET /v1/me`, auth sessions, `PATCH /v1/me`) has `is_under_13: false` for every account (D1), and no other age key.
- [ ] AC12 `POST /v1/admin/accounts` without age fields returns 201. With old age fields, 201 and they are ignored.
- [ ] AC13 `GET /v1/admin/accounts/{publicId}` details contain none of `ageConfirmedAt`, `birthYear`, `birthMonth`, `ageGivenAt`, `guardianAgreedAt`. The details query count is unchanged (query-count test stays green).
- [ ] AC14 `users` has no `age_confirmed_at`, `birth_year`, `birth_month`, `age_given_at`, `guardian_agreed_at` (MySQL schema test).
- [ ] AC15 `ApiErrorCode` has no `age_confirmation_required`, `age_too_young` or `guardian_agreement_required`.

Ads and buying (app)
- [ ] AC16 For every account, and before the account loads, the SDK request configuration is exactly D2's object. A unit test holds it per platform. Switching accounts by hand-over does not change it.
- [ ] AC17 Opening Buy points goes straight to the packs, with no parent screen. "Points are not real money" still shows above the Buy button.
- [ ] AC18 Ad points, sending and receiving work exactly as today. Recipient names still show as first name + last initial.

Admin
- [ ] AC19 New account form has email, password, names and Email verified, no age fields, and a static 18+ note (T3). It submits with valid email and password.
- [ ] AC20 Account details shows no age, born or guardian rows, and the place and education level rows are unchanged.

Landing and legal
- [ ] AC21 Reviewer privacy, terms and delete-account pages carry T4's text as approved by T5, with the release-day dates. They do not mention birth month/year, a guardian tick, under-13 ads or the under-11 refusal. The ad-filter sentence matches D2 (or OQ3's answer).

Whole change
- [ ] AC22 The Goal's grep returns only: `is_under_13` in `UserResource`, the app's `api/auth.ts` type comment and the mock payload (D1), the old specs under `docs/specs`, and the earlier dated change-log comments in `reviewerLegalContent.ts`. The word "guardian" is also allowed where T5's approved legal text uses it. Also allowed (T9 QA, 21 Dec): `SeasonPageBand` (case-insensitive "AgeBand" match), the SDK option `tagForUnderAgeOfConsent` (D2), the teacher site's "guardian contacts" in `gradely-landing/lib/content.ts`, and `gradely-reviewer-api/docs/specs/reviewer-admin-add-user.md` (old spec). Test files (`tests/`, `__tests__/`, `*.test.ts(x)`) and `docs/qa/` are outside the grep's scope (T11, 21 Dec): they name the removed fields on purpose to prove they are gone.

## Data model (database-architect)

Table `users`, file `2026_12_19_000001_create_users_table.php` (edited in place, per the project rule "one create per table until launch"):

| Column | Change |
| :- | :- |
| `age_confirmed_at` TIMESTAMP NULL | removed |
| `birth_year` SMALLINT UNSIGNED NULL | removed |
| `birth_month` TINYINT UNSIGNED NULL | removed |
| `age_given_at` TIMESTAMP NULL | removed |
| `guardian_agreed_at` TIMESTAMP NULL | removed |

- No new column, no index change. None of the removed columns had an index or a foreign key.
- Existing data: none kept. Prod is wiped and rebuilt (backup → `db:wipe` → `migrate` → recreate `ed-admin` and the demo account), per `reviewer-migrations-fresh-create`. Local and test DBs use `migrate:fresh`.
- `down()` is the table drop, as today.
- Server backups taken before the wipe hold birth month/year for at most `BACKUP_KEEP_DAYS` (14) and then rotate out (`ops/backup.sh`). No manual purge (R4).

## API contract (backend-laravel)

Base `/v1`. Success and error envelopes are unchanged (`success`/`result`, `success:false`/`code`/`message`/`errors`).

| Endpoint | Auth | Request body | Response | Change |
| :- | :- | :- | :- | :- |
| `POST /auth/register` | none | `email` string req, `password` string 8–72 req, `first_name`/`last_name` string ≤100 optional | 201 pending sign-up (`needs_verification`, no token), as today; 422 `validation_failed`, `email_taken` as today | `birth_year`, `birth_month`, `guardian_agreed` no longer validated or read (ignored if sent) |
| `POST /auth/social/google` | none | `id_token` req | 200 session as today | age keys gone; a new identity makes the account directly; never `age_confirmation_required` |
| `POST /auth/social/apple` | none | `id_token` req, `first_name`, `last_name`, `authorization_code` nullable | 200 session | same as above |
| `POST /auth/social/apple/web/complete` | none | `state`, `handoff`, `code_verifier` req | 200 session | same; the handoff is spent on success as today |
| `GET /me`, `PATCH /me`, auth session `user` | bearer | — | `UserResource` | `is_under_13` is always `false` (boolean, never null), deprecated (D1). All other keys unchanged |
| `POST /admin/accounts` | admin bearer | `email`, `password`, `firstName`, `lastName`, `emailVerified` | 201 as today | `birth_year`, `birth_month`, `guardian_agreed` gone (ignored if sent) |
| `GET /admin/accounts/{publicId}` | admin bearer | — | details | `ageConfirmedAt`, `birthYear`, `birthMonth`, `ageGivenAt`, `guardianAgreedAt` removed (internal APK, shipped together) |

Error codes removed from `ApiErrorCode`: `age_confirmation_required`, `age_too_young`, `guardian_agreement_required`. No code is added or renamed.

Laravel layers after the change: Form Request (no age trait) → `toData()` DTO without `declaredAge` → thin Controller → Service (no `DeclaredAgeService`) → `UserRepositoryInterface::create(email, password, firstName, lastName)` → Resource. No new class.

## App and admin interfaces (mobile-react-native)

```ts
// gradely-reviewer-app/src/api/auth.ts
export type Registration = { email: string; password: string };            // DeclaredAge removed
// signInWithGoogle(idToken: string); signInWithApple({ idToken, firstName?, lastName?, authorizationCode? });
// redeemAppleWebHandoff({ state, handoff, codeVerifier })                  // no declaredAge params
// AccountUser: isUnder13 removed (payload key is still sent by the server and ignored)

// gradely-reviewer-app/src/api/errors.ts: ApiErrorCode union loses
//   'age_confirmation_required' | 'age_too_young' | 'guardian_agreement_required'

// gradely-reviewer-app/src/features/points/ads/adRequestConfiguration.ts
export type AdContentRating = 'G' | 'T';
export function buildAdRequestConfiguration(platform: 'android' | 'ios'): AdRequestConfiguration;
//   android → { maxAdContentRating: 'G', tagForChildDirectedTreatment: false, tagForUnderAgeOfConsent: false }
//   ios     → { maxAdContentRating: 'T', ...same }

// gradely-reviewer-app/src/features/account/components/SignUpAgeNote.tsx  (new; copy LegalNote.tsx's look and links)
export function SignUpAgeNote(): React.JSX.Element;   // rendered under the Create account button on the sign-up tab only
// LegalNote.tsx: text per T3 for the Log in tab; not rendered on the sign-up tab

// gradely-reviewer-admin/src/api/accounts.ts
// CreateAccountBody = { email: string; password: string; firstName?: string; lastName?: string; emailVerified?: boolean }
// AccountDetails: ageConfirmedAt, birthYear, birthMonth, ageGivenAt, guardianAgreedAt removed
```

No `src/db` change, no migration, no new stored key.

## Copy (copywriter, T3), addressed to parents and adult reviewees

One file `docs/specs/reviewer-adults-only-copy.md`, with every string keyed to its file and key or line:
1. The sign-up line (Ed's sentence, polished only if needed) and the Log in tab legal note.
2. FAQ: new "Who is Gradely Reviewer for?" answer (adults 18+, parents reviewing with their children, college and board reviewees). Remove the two age entries. Remove birth month/year from the "what we keep" and "delete" answers.
3. What's New 1.0 lines replacing lines ~30–31 (D7).
4. Admin: the 18+ note on the new-account form, and the details card label if "Where the student is" changes.
5. Landing `reviewerContent.ts`: pill (~41), FAQ heading (~67), privacy lead (~64), buying line (~187), Reviewer cross-promo on the teacher page (~217–218, "For your students"), all re-aimed at parents and reviewees.
6. Any onboarding or level-step line that assumes the account holder is the student (audit `app/onboarding.tsx` and `src/features/educationLevel/**`, report the lines; do not touch `src/features/templates/**`).
Rules: no "11", "13", "under 18", "guardian tick" or "birth" left. Copy is plain and short and follows the voice guide.

## Legal (legal-compliance T4, reviewed by senior-lawyer T5)

T4 drafts `docs/specs/reviewer-adults-only-legal.md` with replacement text for every block named in the landing removal list. The draft must cover:
- Eligibility: 18 or older. The account holder is the adult, and a parent who reviews with a child is responsible for that child's use on their phone. If we learn an account belongs to someone under 18, we delete it (via the existing `accounts:delete`).
- What we collect: the list without birth month/year, age times or guardian time. Everything about the child (topics, names typed into questions, answers) stays on the phone, as today.
- Ads: the sentence matches D2 (non-personalised; Google's filters at G on both platforms, per T5).
- Remove the on-phone 24 h refusal disclosure.
- Server backups from before the wipe: whether a line is needed (default: no, since prod data was test data; T5 confirms).
- Release reminders for store forms (below), as a checklist for Ed.

T5 (senior-lawyer) answers, in the same file:
- Q-L1: Is the one-line "By signing up, you confirm you're 18 or older…" (browsewrap-style confirmation, no tick, `created_at` as the record) enough under PH law (DPA 2012, NPC guidance, Consumer Act, e-Commerce Act) and the store policies? Default if unsure: the line plus terms clause are enough, and no stored acceptance field.
- Q-L2: With Grade 1–3 (and other elementary) template content, does an 18+ listing create risk? Covers Play's "appeals to children" test and Families policy, Apple's age-rating accuracy and the Kids category, and the risk that a child is in fact the end user on the parent's phone. Give a recommendation with options (e.g. keep 18+ and market only to parents; neutral, non-childlike store art; or keep a Families listing). Default: 18+ stays, and store text and art address parents.
- Q-L3: Is a T (iOS) max ad rating acceptable when a child may watch the screen beside the parent (OQ3)?
- Q-L4: Review T4's text before T8 ships.

## Risks

| # | Risk | Mitigation (default) |
| :- | :- | :- |
| R1 | Old builds (iOS 1.0 (16) in review, Play testing builds, phones without the OTA) still show the birth dialog and, with no `is_under_13`, would treat adults as children | D1 keeps `is_under_13: false`. The API ignores age keys from old builds (AC9, AC10). Deploy the API first, then both OTAs in the same session. |
| R2 | Store listings still say 11+/13+ (Play Families target audience, ASC 13+ override, Data safety birth-month row), so the stores disagree with the app and terms | Release reminders below. Ed updates them before or with the release. **Corrected by T5:** this is not the safe direction, because Play still lists children. The Play target audience (18+ only, C1 in the legal file) must be submitted before the Android OTA. |
| R3 | Elementary (Grade 1–3) templates make the app look child-directed, so Play may treat it as "appeals to children" despite 18+ | T5 Q-L2. Copy and store text address parents. Ed decides on the lawyer's options (OQ4). |
| R4 | Birth month/year stays in server backups after the wipe | Backups rotate out in 14 days (`BACKUP_KEEP_DAYS`). The data is test data (prod is disposable until launch). T5 confirms no notice is needed. |
| R5 | A minor signs up anyway | Terms clause plus deletion on discovery (T4). No technical age check, by Ed's choice (decision 3). |
| R6 | Collision with the concurrent grade-filter work | No task edits `src/features/templates/**` or `src/features/preferences/**`. If both touch `whatsNew/releases.ts` or `faqEntries.ts`, edit only the age entries and rebase on the other agent's version. |
| R7 | Prod wipe deletes testers' accounts and points | Expected (prod = dev until launch). Back up first, then recreate `ed-admin` and the demo account. Ed's go only. |
| R8 | Removing the age dialog also removes the Apple-web "handoff held unspent" path, so a refactor breaks Apple web sign-in on Android | AC4 on a real Android device (T9 device script). Keep the held-handoff code if anything other than age uses it. |

## Release reminders (Ed; not build tasks)

- Play Console: target audience → 18+ only (leaves Families). Data safety: remove the birth month/year (+ guardian time) row. Content rating questionnaire if it asks about the audience.
- App Store Connect: age rating 13+ override → 18+ (or per T5). App Privacy: remove the birth month/year data type if it was declared. Review notes for the build in review.
- AdMob console: app-level child-directed/max-rating settings to match D2 (or OQ3).
- Store listing text and screenshots: address parents and reviewees (`gradely-assets/store-listing/reviewer-google-play.md`, `gradely-assets/reviewer/store-listing/app-privacy.md`, `play-target-audience-and-data-safety.md`, `reviewer-store-age-and-ads-forms.md` notes).
- gradely-app (teacher): check any in-app Reviewer promo that says "for your students".
- When the minimum Reviewer app version passes the builds that read `is_under_13`, remove it from `UserResource` (contract step for D1).
- Memory note "Reviewer is 11+" is superseded by this decision.

## Tasks

| ID | Owner | Area | Done when |
| :- | :- | :- | :- |
| T1 | database-architect | api: `create_users_table` migration, `UserFactory`, `ReviewerDemoSeeder`, `ReviewerSchemaMySqlTest` | The five columns are gone. `migrate:fresh` and `db:seed` run in the container. The schema test asserts the columns are absent (AC14). |
| T2 | backend-laravel | api: everything in the API removal list (requests, DTOs, services, repository, model, resources, enum, comments) and tests | AC9–AC15 covered by feature tests. The six age-only test files (`AgeConfirmationTest`, `DeclaredAge{Account,Boundary,Qa}Test`, `Unit/DeclaredAgeRuleTest`, `Unit/Services/DeclaredAgeServiceTest`) are deleted. Every other test is cleaned of age fields and states. Admin details and list query-count tests are green. `pint --test` and `php artisan test` are green in the container. |
| T3 | copywriter | `docs/specs/reviewer-adults-only-copy.md` | Every string in the Copy section is keyed to its file. The sign-up line is final, pending T5. None of the banned words remain. |
| T4 | legal-compliance | `docs/specs/reviewer-adults-only-legal.md` | Replacement text exists for every landing legal block in the removal list, plus the store-form reminder checklist. |
| T5 | senior-lawyer | review in the same legal file | Q-L1 to Q-L4 answered with a recommendation each. T4 text approved or corrected. |
| T6 | mobile-react-native | gradely-reviewer-app: the app removal list, `SignUpAgeNote`, ads, buy, mock, FAQ, What's New (not `features/templates/**` or `features/preferences/**`) | AC1–AC8, AC16–AC18 pass against the mock server. A unit test holds D2's exact config per platform. typecheck, lint, test and `check:ui` are green. |
| T7 | mobile-react-native | gradely-reviewer-admin: the admin removal list + copy | AC19–AC20 pass. typecheck, lint and test are green. A release APK builds. |
| T8 | frontend-react | gradely-landing: `reviewerLegalContent.ts` (T4/T5 text), `reviewerContent.ts` (T3), tests, dates | AC21 holds. The landing part of AC22's grep is clean. vitest, lint and `next build` are green. |
| T9 | qa-tester | `docs/specs/reviewer-adults-only-qa.md` + missing tests + device script | Every AC maps to a case. The device script covers email sign-up, first Google, first Apple (iPhone), Apple web (Android), an old-build-style request with age keys (curl), Buy points, an ad on each platform, and a phone holding the old refusal key. |
| T10 | code-reviewer | all four diffs | No dead age code, no orphaned imports or tests, layers per CLAUDE.md, the AC22 grep is clean, and D1's constant is commented. |
| T11 | test-runner | all four projects | API (container), app, admin and landing suites are all green, and the counts are reported. |

Order and parallel groups (at most 3 at a time):
- **Group A:** T1, T3, T4.
- **Group B:** T2 (after T1), T5 (after T3 and T4), T7 (the contract above is enough to start).
- **Group C:** T6 (after T3; it can start the removal at once and drop in the final line after T5), T8 (after T5), T9 plan (any time; tests after T2/T6/T7/T8).
- **Then:** T10 → T11 → T9 device script → Ed's go: API deploy with prod wipe → both OTAs → admin APK → landing deploy.

## Open questions (only Ed can answer; defaults are taken unless he says otherwise)

1. **Keep `is_under_13: false` in `/me` for old builds (D1)?** Default: **yes**, removed once the minimum app version passes the builds that read it. The alternative, removing it now, makes un-updated builds show child ads and "Ask a parent" to adults.
2. **Personalised ads for adults?** Default: **no, stay non-personalised** (D2). Turning them on needs a store build (AD_ID permission), a consent flow, and Data safety / App Privacy changes.
3. **Max ad rating:** keep G on Android and T on iPhone (today's 13+ setting), or G on both because a child may watch beside the parent? Default: **keep G/T** unless T5 recommends G. It is a one-constant change either way.
4. **Grade 1–3 content vs an 18+ listing:** after T5's Q-L2 answer, choose among the lawyer's options. Default: **18+ stays, and store text and art address parents.**
5. **Who holds the account when a parent reviews with a child:** always the parent's own account (their name and email), with the child using the parent's phone? Default: **yes, one adult per account; no child profiles.** A child profile would be a new feature with its own legal review.

## Progress log

- [tech-lead] spec written
- [database-architect] T1 done
- [copywriter] T3 done
- [legal-compliance] T4 done
- [backend-laravel] T2 done
- [mobile-react-native] T7 done
- [senior-lawyer] T5 done: approved with changes. Strings that override the copy file: legal file §9.3. OQ3 answered: G on both platforms
- [frontend-react] T8 done: Reviewer pages 18+ in gradely-landing (T4/T5 legal text, T3 copy with §9.3, tests); vitest, lint, typecheck and next build green. The "last updated" dates are unchanged and must be set on release day
- [mobile-react-native] T6 done: app 18+ (age step and every under-18 flow removed, SignUpAgeNote, ads G on both platforms, buy straight to packs, FAQ/What's New/onboarding words per T3 + legal 9.3); typecheck clean, lint 0 errors, npm test 514 files / 5258 tests pass, check:ui green. JS only, OTA-safe
- [mobile-react-native] B1 done (21 Dec): dead publisherPrivacyPersonalizationState removed, tests assert what reaches native, D2 amended
- [frontend-react] legal §9.2 point 9 done (21 Dec): owner line added to Reviewer privacy "Who we are" (no name; Terms has no who-we-are paragraph, so privacy only), test added; vitest 770 pass, tsc, lint, next build green; dates unchanged
- [legal-compliance] release store forms (C1–C11) + privacy impact note done (23 Dec): `gradely-assets/reviewer/store-listing/release-18plus-store-forms.md`
