# QA: Reviewer adults only (18+)

Spec: `docs/specs/reviewer-adults-only.md` (T9), with `reviewer-adults-only-legal.md` §9.3 and `reviewer-adults-only-copy.md`.
QA run: 21 Dec 2026 (qa-tester; finishes the run stopped by a usage limit, whose tests are kept and reviewed here).
Status: automated part done. The device script (section 5) is still to run, on the release builds after the API deploy.

## 1. Suite results (21 Dec 2026, uncommitted working trees)

| Repo | Command | Result |
| :- | :- | :- |
| gradely-reviewer-api | `docker exec reviewer-app php artisan test` (local container; SQLite in memory, MySQL tests on `reviewer_testing`) | 1827 passed, 0 failed, 0 skipped |
| gradely-reviewer-api | `vendor/bin/pint --test` on the 3 QA test files | pass |
| gradely-reviewer-api | `migrate:fresh` + `db:seed` + `ReviewerDemoSeeder` on a scratch SQLite file in the container (deleted after) | all DONE; `users` has no age column; Ana and Ben made |
| gradely-reviewer-app | `npx vitest run` | 521 files, 5294 tests: 5292 passed, **2 failed on purpose (B1)** |
| gradely-reviewer-app | `npx tsc --noEmit` | clean |
| gradely-reviewer-admin | `npx vitest run` + `npx tsc --noEmit` | 35 files, 307 passed; clean |
| gradely-landing | `npx vitest run` | 44 files, 769 passed, 1 skipped (`lib/reviewerStoreLinks.test.ts`, existing, not this change) |

Lint, `check:ui`, `next build` and the release APK belong to test-runner (T11).

## 2. Acceptance criteria

| AC | What | Automated test (repo: file) | Manual step | Status |
| :- | :- | :- | :- | :- |
| AC1 | Create account sends at once, body is email + password only, code screen opens | app: `useAuthFormNoAgeStep.test.ts`, `adultsOnlySignUpEndToEnd.test.ts`, `api/__tests__/accountContract.test.ts` | M1 | covered |
| AC2 | 18+ line under Create account, links open Terms / Privacy, bottom note not shown twice | app: `signInScreenLegalLines.test.ts`, `signUpAgeNote.test.ts` | M1 | covered |
| AC3 | Log in tab note carries the 18+ confirmation | app: `signInScreenLegalLines.test.ts`, `signUpAgeNote.test.ts` | M2 | covered |
| AC4 | First Google / Apple (iPhone) / Apple web (Android): account, no dialog, one request | app: `useAuthFormNoAgeStep.test.ts`, `adultsOnlySignUpEndToEnd.test.ts`, `appleWeb/__tests__/appleWebFirstSignIn.test.ts`; api: `OldBuildAgeKeysTest` | M3, M4, M5 | covered (real Google/Apple only by device) |
| AC5 | Existing account sign-in unchanged | app: `adultsOnlySignUpEndToEnd.test.ts`; api: `OldBuildAgeKeysTest::test_an_existing_account_signs_in_unchanged_when_age_keys_are_sent`, existing `SocialAuthTest`, `AuthTest` | M6 | covered |
| AC6 | Double tap sends one request; offline shows the offline message and creates nothing | app: `useAuthFormNoAgeStep.test.ts` | M7 | covered |
| AC7 | No age wording anywhere; old `reviewer.underAgeRefusal` key does not block | app: `noAgeWordingInApp.test.ts` (every string in `app/` + `src/`), `faqEntries.test.ts`, `releases.test.ts`, `useAuthFormNoAgeStep.test.ts`, `adultsOnlySignUpEndToEnd.test.ts` | M8 | covered |
| AC8 | Sign-up line: 4.5:1, links with role link, no clipping at the largest text | app: `signUpAgeNote.test.ts` (role link, no fixed height or line count), **new** `signUpLineContrast.test.ts` (all 9 themes, lowest 6.04:1) | M9 (VoiceOver, TalkBack, largest text) | covered + manual |
| AC9 | Register with and without old age keys: 201, nothing stored | api: `OldBuildAgeKeysTest` (8 old-build shapes), `AgeRuleRemovedTest` (request rules = contract keys) | M10 (curl) | covered |
| AC10 | Google / Apple / Apple web complete: new identity makes the account; age keys ignored | api: `OldBuildAgeKeysTest` (each path x 8 shapes + no-key first try) | M10 | covered |
| AC11 | Every user payload has `is_under_13: false`, no other age key | api: `OldBuildAgeKeysTest::test_every_answer_that_carries_the_account_says_is_under_13_false` (verify, login, `GET /me`, `PATCH /me`, link sign-in); app: `accountContract.test.ts` (mock mirrors it) | — | covered |
| AC12 | `POST /admin/accounts` with and without age fields: 201, ignored | api: `OldBuildAgeKeysTest::test_an_operator_made_account_…`, `AdminAccountCreateTest` | — | covered |
| AC13 | Admin details carry no age keys; query count unchanged | api: `AdminAccountDetailsTest` (exact key list), `AdminAccountQueryCountTest` | — | covered |
| AC14 | `users` has none of the five columns (MySQL) | api: `ReviewerSchemaMySqlTest::test_users_keeps_no_age_columns`; `OldBuildAgeKeysTest` (no table has an age column) | — | covered |
| AC15 | `ApiErrorCode` has none of the three codes | api: `Unit/ApiErrorCodeTest` | — | covered |
| AC16 | Ad request configuration is D2's object (G on both, per T5) for every account, both platforms, set once | app: `adRequestConfiguration.test.ts` (exact frozen object), `adRequestReachesNative.test.ts` (what the package hands its native half, per platform), `adMobAdsGateway.test.ts` (set once per session). Hand-over: holds by construction, the gateway imports nothing about the account and `gatherConsent()` / `initialize()` take no arguments | M11 | covered; **B1** |
| AC17 | Buy points goes straight to the packs, "Points are not real money" above Buy | app: `buyScreenGoesStraightToPacks.test.ts` | M12 | covered |
| AC18 | Ad points, sending, receiving unchanged; first name + last initial | app: existing `rewardedAdFlow*.test.ts`, `mockTransfers.test.ts`, `historyRows.test.ts`; api: existing transfer and ad reward tests | M11, M13 | covered (existing tests, all green) |
| AC19 | Admin new account: email, password, names, Email verified, 18+ note, submits | admin: `components/__tests__/adultsOnly.test.ts`, `newAccountDraft.test.ts`, `useAccountCreation.test.ts` | M14 | covered |
| AC20 | Admin Details: no age, born or guardian rows; place + level unchanged | admin: `components/__tests__/adultsOnly.test.ts` (also with an old server still sending them) | M14 | covered |
| AC21 | Landing privacy / terms / delete-account carry T4/T5 text, no removed rules, ad filter matches D2, release-day dates | landing: `app/reviewer/reviewerAdultsOnly.test.tsx` (whole rendered pages + metadata + JSON-LD), `lib/reviewerLegalContent.test.ts` (one G filter sentence) | M15 | covered, **except the dates (R1)** |
| AC22 | The Goal's grep returns only the allowed hits | api: `AgeRuleRemovedTest`; app: `noAgeWordingInApp.test.ts`; admin: `adultsOnly.test.ts`; landing: `reviewerAdultsOnly.test.tsx`; plus the grep run by hand (section 4) | — | covered; see **B2** |

Totals: 22 of 22 ACs have automated tests. AC4, AC8, AC16 and AC21's dates also need the manual steps.

## 3. Tests added or kept, per repo

The earlier QA run's tests were reviewed and kept as written; this run added one test and corrected a comment.

gradely-reviewer-api
- `tests/Feature/OldBuildAgeKeysTest.php`: all five account-making paths accept 8 old-build age shapes (adult, 11-12 with and without tick, under 11, future month, 16+ tick, wrong types, old column names), answer as without them, and no table stores a key, value or column for an age; `is_under_13: false` on every user payload; existing account untouched.
- `tests/Feature/AgeRuleRemovedTest.php`: the Goal's grep over `app`, `config`, `database`, `routes`, ... finds only `UserResource`'s constant; each account request's `rules()` keys equal the contract exactly.
- `tests/Unit/ApiErrorCodeTest.php`: the three codes are gone.

gradely-reviewer-app
- `src/api/__tests__/accountContract.test.ts`: payload mapping ignores `is_under_13` (false, true or absent); mock server sends the real server's keys; request bodies are the contract's keys only.
- `src/features/account/__tests__/useAuthFormNoAgeStep.test.ts`: AC1, AC4, AC6, AC7 at the hook.
- `src/features/account/__tests__/adultsOnlySignUpEndToEnd.test.ts`: a phone holding the old refusal key, through the mock server: Create account, iPhone Apple, email login; no age in SecureStore or SQLite.
- `src/features/account/appleWeb/__tests__/appleWebFirstSignIn.test.ts`: Android Apple web first sign-in, app killed on Apple's page (incl. a record an old build wrote with an age), back out, refused handoff.
- `src/features/account/__tests__/signInScreenLegalLines.test.ts`, `signUpAgeNote.test.ts`: AC2, AC3, AC8 words, links and layout.
- `src/features/account/__tests__/signUpLineContrast.test.ts` (**new this run**): AC8 contrast, read from the drawn line and the sign-in page in every season theme.
- `src/features/account/__tests__/noAgeWordingInApp.test.ts`: AC7 + AC22 over every string in the app.
- `src/features/points/__tests__/buyScreenGoesStraightToPacks.test.ts`: AC17.
- `src/features/points/ads/__tests__/adRequestReachesNative.test.ts`: AC16 at the package's native boundary, both platforms; holds B1 (comment now points to this file).

gradely-reviewer-admin
- `src/components/__tests__/adultsOnly.test.ts`: AC19, AC20, AC22 (form fields, 18+ note, submit gate, exact create body, Details rows, source grep).

gradely-landing
- `app/reviewer/reviewerAdultsOnly.test.tsx`: AC21, AC22 over the rendered Reviewer pages, home band, metadata and FAQ JSON-LD.

## 4. Bugs and findings

| ID | Test | Where | Expected vs actual | Severity | Owner |
| :- | :- | :- | :- | :- | :- |
| B1 | `adRequestReachesNative.test.ts` "publisher first-party personalization is off" (android + ios), red on purpose | `src/features/points/ads/adMobAdsGateway.ts:28` (with `adRequestConfiguration.ts:26`) | D2 wants `publisherPrivacyPersonalizationState: 'disabled'` to reach the SDK. `react-native-google-mobile-ads` ~17.5.0's `validateAdRequestConfiguration` drops the key, so it never reaches native. Not a regression: the old config had the same key. Ads stay non-personalised, because every request sends `requestNonPersonalizedAdsOnly: true` (green test beside it). Fix options: say so in `adRequestConfiguration.ts` and drop the key, or set it another way the package supports (native config / a later package version, needs a store build). | minor | mobile-react-native |
| B2 | none (spec wording) | `docs/specs/reviewer-adults-only.md` AC22 | The Goal's grep also hits, outside AC22's allowed list: `SeasonPageBand` (the regex is case-insensitive, so `PageBand` matches `AgeBand`) in `src/components/AuthScreen.tsx:4,31`, `src/components/season/SeasonPageBand.tsx:25`; the SDK's own option `tagForUnderAgeOfConsent` in `adMobAdsGateway.ts:37`, `adRequestConfiguration.ts:18,25`; teacher text "guardian contacts" in `gradely-landing/lib/content.ts:323`; and the old spec `gradely-reviewer-api/docs/specs/reviewer-admin-add-user.md`. All are correct code. Proposed reading: add these to AC22's allowed list (the app test already allows the first two). | minor (spec) | tech-lead |
| R1 | none (release step) | `gradely-landing/lib/reviewerLegalContent.ts:73,74,828` | AC21 wants the release-day dates; they still read 20/12/2026, 20/12/2026, 18/12/2026. Expected per T8's note. Set them on release day. | release reminder | frontend-react |

## 5. Manual device script

Run on the release builds after the API deploy (prod wipe) and both OTAs. iPhone = iOS build carrying the OTA; Android = Play testing build carrying the OTA. Use new email addresses you own (plus-addresses), never a real user's. Default text size unless the step says otherwise.

| # | Steps | Expected | iOS | Android |
| :- | :- | :- | :- | :- |
| M1 | Sign-in screen, Create account tab. Read under the button. Enter a new email, password + confirm, tap Create account. | Line reads exactly "By signing up, you confirm you're 18 or older and agree to the Terms and Privacy Policy.", sits directly under Create account and above Google/Apple, readable without scrolling. No bottom note. Tap Terms, then Privacy Policy: each opens the right gradely.ph/reviewer page. Create account opens the code screen at once, no dialog. Code from the email signs you in. | ☐ | ☐ |
| M2 | Log in tab. | Bottom note: "By continuing, you confirm you're 18 or older and agree to the Terms and Privacy Policy." Sign-up line not shown. | ☐ | ☐ |
| M3 | Log in tab, Continue with Google, a Google account never used on the Reviewer. | Account made, onboarding opens. No age, birthday or parent screen at any point. | ☐ | ☐ |
| M4 | iPhone: Continue with Apple, an Apple ID never used on the Reviewer (try Hide My Email once). | Account made, onboarding opens. No age screen. | ☐ | n/a |
| M5 | Android: Continue with Apple (web), an Apple ID never used. Repeat once and force-stop the app while on Apple's page, then reopen. | Account made, onboarding opens, no age screen. After the kill, reopening finishes the same sign-in or returns to the sign-in screen with nothing half-made. Backing out of Apple's page is silent. | n/a | ☐ |
| M6 | Log out, log back in with each account from M1, M3, M4/M5. | Same account, same points, no new screen. | ☐ | ☐ |
| M7 | Create account: double tap fast. Then airplane mode on, tap Create account. | One code email only. Offline: today's offline message, no account made (log in later with that email fails as unknown). | ☐ | ☐ |
| M8 | A tester phone that was refused as under 11 by an old build (holds `reviewer.underAgeRefusal`), updated to the OTA. Open and sign up. | Sign-up works at once, no 24 h refusal screen. | ☐ | ☐ |
| M9 | Accessibility: VoiceOver (iOS) / TalkBack (Android) on the Create account tab; then the largest text size (iOS Larger Text max; Android Font size max + Display size max). | Reader reads the sentence, then "Terms, link" and "Privacy Policy, link"; both open with a double tap. At the largest size the line wraps fully, nothing clipped or overlapping the buttons. | ☐ | ☐ |
| M10 | Old-build request (terminal): `curl -s -X POST "$REVIEWER_API/v1/auth/register" -H 'Content-Type: application/json' -d '{"email":"qa+old1@<your domain>","password":"correct-horse","birth_year":2015,"birth_month":11,"guardian_agreed":false}'`. Then delete that account with `accounts:delete`. | 201, `"needs_verification":true`, no `age_` or `guardian_` error. | — | — |
| M11 | Points tab, Watch an ad (Earn on), on each platform; watch to the end. | Ad plays (family-safe content), points rise by the ad reward. Repeat after a hand-over to another account on the same phone: ads still play the same way. | ☐ | ☐ |
| M12 | Points → Buy points. | Packs show at once, no parent screen; "Points are not real money" above Buy. Do not complete a real purchase unless on a license tester account. | ☐ | ☐ |
| M13 | Send points by User ID from account A to account B; open B's history. | Sender shows as first name + last initial. Balances move as before. | ☐ | ☐ |
| M14 | Admin APK: Add a user (email, password, names, Email verified). Open the new account's Details. | Form shows "Add only people who are 18 or older." and no birth or guardian field; Add works. Details show City, Region, Place code, Education level, no age, born or guardian row. | n/a | ☐ |
| M15 | gradely.ph/reviewer, /reviewer/privacy, /reviewer/terms, /reviewer/delete-account (Mac Chrome, with `-L` if curling). | "18 or older" on each; no birth month/year, guardian tick, under-13 ads or under-11 refusal; ad filter sentence says general audiences on both; dates are the release day (R1). | — | — |
| M16 | What's New (1.0) and Settings → FAQ. | No birth, guardian, "under 13" or "ask a parent" text; "Who is the Reviewer for?" says 18 or older. | ☐ | ☐ |

## 6. Not tested automatically, and why

- Real Google, Apple and Apple web sign-in, and real email delivery: third-party services; M1, M3 to M5.
- What the native AdMob SDK finally applies and the ads served (rating G): only checkable on a device and in the AdMob console; M11.
- Screen readers and the largest text sizes: device only; M9.
- Real purchases: payment sandbox / license tester only; M12.
- Store forms (Play target audience, Data safety, App Store age rating) and the AdMob console: Ed's release reminders, out of scope.
