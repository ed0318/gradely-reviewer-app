# Reviewer: minimum age 11, QA plan (T7)

Spec: `reviewer-age-11-plus.md`. Status: **plan only** (16 Dec 2026). Builders have not landed yet, so no test files exist for this. Every case below becomes a test when its task lands (T1/T2 API, T4/T5 app, T6 landing), except for the rows marked **Device**.

Levels: **API** = PHPUnit feature test in `gradely-reviewer-api/tests/Feature` (asserts the DB, not only the JSON). **API-U** = unit test next to `tests/Unit/SendableUnitsRuleTest.php`. **App** = Vitest in `gradely-reviewer-app/src/**/__tests__`. **Land** = `gradely-landing/lib/reviewerLegalContent.test.ts`. **Device** = the script at the end.

Time is always frozen. API tests use `CarbonImmutable::setTestNow(<UTC instant>)`. App tests set the `serverNow()` offset and fake the phone clock and zone separately. Nothing in these tests sleeps or reads the real clock.

## 1. Questions for tech-lead (my proposed reading, used below until you answer)

| # | Gap | Proposed reading |
| :- | :- | :- |
| Q1 | AC5 vs AC9: after an under-11 refusal, should Google or Apple on the **Log in** tab still sign in to an existing account (for example a sibling's)? | Yes. The session block applies only where an account would be made. Google and Apple still send the credential. Only an `age_confirmation_required` answer shows the refusal instead of the dialog. Create account shows the refusal at once. |
| Q2 | AC15 "turning 13 … without an app restart": the app never sees the birth month, so when does it learn the new `is_under_13`? | On the next `/me` read (app foreground or account refresh). It is not computed on the phone. The test makes `/me` flip and asserts the next ad load uses the 13+ config. |
| Q3 | AC14: what happens if `setRequestConfiguration` rejects when the config changes? | Fail closed: no ad is requested, and the screen shows the usual "ad didn't load" message. The child config is never silently skipped. |
| Q4 | Only one of `birth_year` / `birth_month` stored (should be impossible) | Treat as unknown, so `is_under_13 = true`. |
| Q5 | Deploy order (R1) | **API first, then both OTAs.** A new OTA against the old API fails every sign-up (old API wants `age_confirmed`) and shows everyone the child config. See K5. |

## 2. Shared vectors (server `DeclaredAgeRule` and app `declaredAgeBand` run the same table)

| ID | Now (UTC) | Manila | Birth | Band | `is_under_13` |
| :- | :- | :- | :- | :- | :- |
| V1a | 2026-12-16 04:00 | 16 Dec 12:00 | Nov 2015 | eleven_to_twelve | true |
| V1b | same | same | Dec 2015 | under_11 | n/a |
| V1c | same | same | Nov 2013 | thirteen_plus | false |
| V1d | same | same | Dec 2013 | eleven_to_twelve | true |
| V2 | 2026-11-30 15:59:59 | 30 Nov 23:59:59 | Nov 2015 | under_11 | n/a |
| V3 | 2026-11-30 16:00:00 | 1 Dec 00:00:00 | Nov 2015 | eleven_to_twelve | true |
| V4 | 2026-12-31 15:59:59 | 31 Dec 23:59:59 | Dec 2013 | eleven_to_twelve | true |
| V5 | 2026-12-31 16:00:00 | 1 Jan 2027 00:00 | Dec 2013 | thirteen_plus | false |
| V6 | 2027-02-28 15:59:59 / 16:00:00 | 28 Feb / 1 Mar | Feb 2016 | under_11 / eleven_to_twelve | (no day-of-month or leap logic) |
| V7 | 2026-12-16 04:00 | 16 Dec | Dec 2026 (current month) | under_11 (valid input, refused by band) | n/a |
| V8 | 2026-11-30 16:00 | 1 Dec (UTC still Nov) | Dec 2026 | valid input (Manila month), under_11 | n/a |
| V9 | 2026-12-16 04:00 | 16 Dec | Jan 2027 / 2027 any | `validation_failed` on `birth_month` / `birth_year` | n/a |
| V10 | 2026-12-16 04:00 | 16 Dec | Jan 1906 / Dec 1905 | thirteen_plus / `validation_failed` on `birth_year` | false / n/a |

App extra: the same table with the phone zone set to America/Los_Angeles and the phone clock 2 days off from `serverNow()`. The band must still come from the server clock in Manila (R5).

Legacy `is_under_13` (API-U and API): L1 no birth + `age_confirmed_at` set → false. L2 neither set → true. L3 13+ birth, no `age_confirmed_at` → false. L4 11–12 birth → true. L5 year only (Q4) → true.

## 3. Coverage map

Today every AC is **not covered**. The existing 16+ tests assert the old behaviour and are listed in §5 for rewriting, not deleting.

| AC | Cases | Level |
| :- | :- | :- |
| AC1 dialog opens empty, Continue disabled, no age control on tab | F1, F2 | App, Device D2 |
| AC2 tick appears for 11–12, clears on 13+ | F3, F4 | App, Device D3 |
| AC3 13+ stores 3 fields, guardian null | R1, R2 | API |
| AC4 11–12 + tick stores `guardian_agreed_at = age_given_at` | R3, R4 | API, Device D3 |
| AC5 under-11 refusal, no account made, 24-hour block on the phone (Ed decision 7, 16 Dec; was session-only) | R5, F5, F6, F7 | API, App, Device D4 |
| AC6 future month/year blocked (picker + server) | R6, F8, V7–V10 | API, App |
| AC7 double tap sends one request | F9, R12 | App, API |
| AC8 offline keeps values | F10 | App, Device D5 |
| AC9 existing/linkable account never asked | S1, S2, G1 | API, App, Device D6 |
| AC10 first sign-in retry with same credential/handoff | S3–S7, G2–G5 | API, App, Device D6, D7 |
| AC11 server `age_too_young` / `guardian_agreement_required` drive the dialog | G6, G7 | App |
| AC12 Apple web pending record has no age value | G8 | App, Device D7 |
| AC13 `is_under_13` on every user payload | P1–P4 | API |
| AC14 child config for under-13 / unknown, UMP flag | A1–A6, A9 | App, Device D8 |
| AC15 13+ config unchanged; switch without restart | A1–A4, A7, A8, A10 | App, Device D9 |
| AC16 ads/send/receive unchanged for every age | P5, P6 | API (existing suites run with an under-13 factory state) |
| AC17 Ask-a-parent gate, every visit | B1–B6, B8, B9 | App, Device D10 |
| AC18 not-real-money line for everyone | B7 | App, Device D10 |
| AC19 deletion erases the 4 fields | E1–E3 | API, Device D12 |
| AC20 no "16" in user-facing copy | C1–C3 | App, API, Land (+ grep in self-check) |
| AC21 landing legal pages | C4 | Land, Device D13 (visual) |
| Accessibility | X1–X3 | App, Device D11 |
| R1 old 16+ builds after API deploy | K1–K5 | API, Device D14 |

## 4. Test cases

### API: register (`AgeConfirmationTest` rewritten, rule in `DeclaredAgeRuleTest`)
- **R0** `DeclaredAgeRule` unit test: every V row and L row (API-U).
- **R1** 13+ (V1c) → 201. The row has `birth_year` 2013, `birth_month` 11, `age_given_at` = frozen now, `guardian_agreed_at` null, `age_confirmed_at` null.
- **R2** 13+ with `guardian_agreed: true` → 201, `guardian_agreed_at` still null (tick ignored outside 11–12).
- **R3** 11–12 (V1a) with tick → 201, `guardian_agreed_at` = `age_given_at` = frozen server time (not a client value).
- **R4** 11–12 without tick, with `false`, with `"yes"` → `guardian_agreement_required` / `guardian_agreement_required` / `validation_failed` on `guardian_agreed`. No user, no token, no welcome-bonus row, no `Registered` event (`Event::fake`).
- **R5** under-11 (V1b, V2) → 422 `age_too_young`, the message has "11" and no "16", nothing written (users, tokens, points ledger, jobs via `Queue::fake`).
- **R5b** Boundary pair V2 then V3 for the same email: refused, then accepted.
- **R6** Validation: missing either field, month 0/13, `"12"` string (decide: Laravel `integer` accepts numeric strings, so assert what the request says), 12.5, null, V9, V10, V8 (Dec accepted at 30 Nov 16:00 UTC). Each gives `validation_failed` on the right field, or is accepted where stated.
- **R7** Old body `age_confirmed: true` without birth fields → `validation_failed` on `birth_year` and `birth_month` (K1).
- **R12** Two concurrent registers with the same email and 11–12 band → one 201, one `validation_failed` email taken, one row.

### API: Google, Apple, Apple web (`SocialAuthTest`, `AppleSignInTokenCaptureTest`, `AppleWebSignInTest`)
- **S1** Existing account: Google and Apple with and without age fields → 200, birth columns unchanged (null for legacy stays null), `age_confirmed_at` untouched.
- **S2** Linkable account (same verified email): links, no age asked, nothing new stored.
- **S3** New identity, no fields → `age_confirmation_required`, no user. Then the same token with 13+ fields → 201 with the fields stored. Run for all three endpoints.
- **S4** New identity with under-11 → `age_too_young`. 11–12 without tick → `guardian_agreement_required`. Neither writes a row.
- **S5** Apple native: the authorization code is **not** exchanged on any of the 3 refusals (`Http::fake`, assert no call to Apple's token URL) and is exchanged once on the accepted resend. Extends the existing `test_the_code_is_not_spent_on_the_age_confirmation_refusal…`.
- **S6** Apple web: the handoff stays unspent after each of the 3 refusals, completes on the resend, and a second redeem of the spent handoff fails. Refusals to a caller without the rightful verifier still spend or deny as today.
- **S7** Apple web handoff older than its TTL while the dialog was open → `expired` (existing code path). Nothing created.

### API: payload, admin, deletion
- **P1** `GET /v1/me` `is_under_13` for L1–L5 and V1a/c/d, typed bool, never null.
- **P2** The same key on register 201, social 200/201, Apple web complete, `PATCH /me`.
- **P3** V4 → V5 (`setTestNow` moves): the same user's `/me` flips true → false with no write.
- **P4** `/me` query count is unchanged from today (the resource reads columns, no query). Birth month and year are never in any payload, including admin.
- **P5** `AdminAccountDetailsTest`: `ageConfirmedAt` = `age_confirmed_at` for a legacy row, = `age_given_at` for a new row, null when neither.
- **P6** Ad tokens, the ad credit, send and receive tests rerun with the factory `underThirteen()` state. Same results (AC16).
- **E1** `DELETE /v1/me` for an under-13 user → no row with that id. Assert the 4 columns' values are not in any table (users only today).
- **E2** The same through `accounts:delete` (`DeleteAccountCommandTest`) and admin deletion (`AdminAccountDeletionTest`).
- **E3** Migration (T1): up adds 4 nullable columns with no default; down drops exactly those; MySQL test (`*MySqlTest` pattern).

### App: age dialog (replaces `useAuthFormAge.test.ts`, `ageWords.test.ts`)
- **F1** The Create account tab has no age control. Tapping Create account with a valid form opens the dialog. Month and Year empty, Continue disabled. Invalid email: no dialog.
- **F2** Only Month picked, or only Year: Continue disabled.
- **F3** 11–12 pick → the tick shows unticked, Continue disabled until ticked.
- **F4** Tick, then switch to 13+ → the tick is hidden. Switch back → shown **unticked** (cleared, not remembered).
- **F5** Under-11 → refusal text, no `register` call (mock spy), fields cleared.
- **F6** After F5 (the block lasts 24 hours on the phone, also after a restart; Ed decision 7): Create account shows the refusal without the dialog. Google/Apple behave per Q1.
- **F7** A relaunch within 24 hours → the block is still there (SecureStore key `reviewer.underAgeRefusal` holds only the refusal time, no birth date; AsyncStorage and SQLite untouched). After 24 hours on the server clock it is gone. A phone date moved forward with no server answer ends it in memory only and leaves the key alone. Sign-out and hand-over do not clear it.
- **F8** Year list ends at the Manila year from `serverNow()`. For that year, months after the Manila month are absent. With V8 timing, December is offered while UTC is still November. The phone clock set to Jan 2027 does not add 2027.
- **F9** Double tap Continue → one request, button busy and disabled until it settles.
- **F10** Network error on Continue → offline message, dialog open with the same values, no account state.
- **F11** Cancel or Android back on the dialog → closed, nothing sent, form values kept.
- **F12** `mockServer` mirrors the server: V rows, the 3 error codes, `is_under_13` on its user (extends `mockServer.test.ts`).

### App: social retry
- **G1** Google/Apple for an existing account (mock) → no dialog.
- **G2** `age_confirmation_required` → dialog. Continue resends the **same** idToken / Apple credential with `birth_year`, `birth_month`, `guardian_agreed`. No second native sheet (spy on the Google/Apple modules: called once).
- **G3** Cancel after G2 → sign-in ends, no session, no token stored.
- **G4** Apple web: the resend uses the same unspent handoff (extends `appleWebAgeConfirmation.test.ts`).
- **G5** Resend fails because the credential expired while the dialog was open (Apple identity tokens last about 10 min, the handoff has its TTL) → a clear "start again" message, not the age refusal. Proposed copy goes to T3.
- **G6** Server `age_too_young` on the resend (phone thought 11–12) → the AC5 refusal and the 24-hour block.
- **G7** Server `guardian_agreement_required` → the dialog stays open, the tick is shown and unticked, other values kept.
- **G8** The pending Apple web SecureStore record written before leaving for Apple's page has no `age*`/`birth*` key (`pendingAppleWebSignIn.test.ts`).

### App: ads (`adRequestConfiguration.test.ts`, `adMobAdsGateway.test.ts`, a `useRewardedAd` test)
Exact objects, `toStrictEqual`:

| Case | Platform | Account | `maxAdContentRating` | `tagForChildDirectedTreatment` | `tagForUnderAgeOfConsent` | personalization |
| :- | :- | :- | :- | :- | :- | :- |
| A1 | android | under 13 | G | true | true | disabled |
| A2 | ios | under 13 | PG | true | true | disabled |
| A3 | android | 13+ | G | false | false | disabled |
| A4 | ios | 13+ | T | false | false | disabled |
| A5 | android / ios | not loaded (`null` account) | as A1 / A2 | | | |
| A6 | android / ios | `isUnder13` absent (old server) | as A1 / A2 | | | |

- **A7** Gateway: the first load applies the config, then calls `initialize` once. The same config on the next load → no re-apply. A changed config → `setRequestConfiguration` before `load`, and `initialize` is not called again. Order checked with the existing `order` array.
- **A8** Hand-over or sign-out/sign-in from under-13 to 13+ and back, in one JS session → configs A1 → A3 → A1 on the next three loads.
- **A9** UMP: `gatherConsent`/`requestInfoUpdate` receives `tagForUnderAgeOfConsent: true` for under-13 and unknown, false for 13+.
- **A10** Q3: `setRequestConfiguration` rejects → `load` not called, the flow reports a load failure, no token requested.

### App: Buy points
- **B1** Under-13 → "Ask a parent before you buy" shows, and no pack or Buy button is rendered.
- **B2** Continue → packs shown. **B3** Not now → `router.back()`, no purchase call.
- **B4** Leave and return to Buy → the gate shows again (nothing stored, spies on the stores).
- **B5** `isUnder13` undefined → the gate shows. **B6** 13+ → no gate.
- **B7** The not-real-money note renders above the Buy footer for 13+ and for under-13 after Continue. No purchase can start before it has rendered.
- **B8** Every entry point reaches the gate: Points tab, Earn, Send (`SendFormStep`), not-enough-points (`ChargeSheets`), deep link `/points/buy`.
- **B9** Android back on the gate leaves Buy.

### Copy, legal, accessibility
- **C1** App: a test scans the string modules (FAQ, What's New, account errors, dialog) for `/16 or older|16 and up|aged 16|under 16|at least 16|16 or 17|16\+/i` (the AC20 pattern plus the two the copywriter found). The 13 Dec What's New line is replaced (OQ4).
- **C2** API: every `ApiErrorCode` message and `lang/` string free of the same pattern. **C3** The AC20 grep over all three repos in the self-check, with the allowed exceptions listed.
- **C4** Landing: privacy, terms and delete-account carry the new age section, the "birth month and year…" item, no 16, and the new page date.
- **X1** The dialog pickers and tick have accessible labels and roles (checkbox, checked state). **X2** The refusal has `accessibilityLiveRegion`/announce. **X3** 44 pt targets (style assertion on hit areas).

### Old builds after the API deploy (R1)
- **K1** Old register body → `validation_failed` (R7). The old app shows a generic error and makes no account. Device D14.
- **K2** Old build, new Google/Apple identity: it sends `age_confirmed: true` → the server answers `age_confirmation_required` again. The old app's "One more thing" loops but stays cancellable and creates nothing. Accepted by R1. Device D14 confirms there is no crash.
- **K3** Old build, existing account → signs in (S1).
- **K4** **Risk:** an under-13 account signed in on a not-yet-updated build gets the old 16+ config (iOS T, not child-directed), because old builds ignore `is_under_13`. Mitigation: confirm both OTAs reached every tester before making any under-13 test account (check the update id in Settings).
- **K5** New OTA against the old API → sign-up fails, and everyone gets the child config and the parent gate. Hence Q5: API first.

## 5. Existing tests to rewrite (never skip or delete without a replacement)
API: `AgeConfirmationTest` (all 6 tests assert 16+), the age test in `AppleSignInTokenCaptureTest`, `AppleWebSignInTest::test_a_new_account_without_the_age_confirmation…`, `AdminAccountDetailsTest`, `MeTest` payload shape. App: `useAuthFormAge.test.ts`, `ageWords.test.ts`, `appleWebAgeConfirmation.test.ts`, `adRequestConfiguration.test.ts` (A3/A4 must keep today's exact objects), `adMobAdsGateway.test.ts` (AC29 order), `mockServer.test.ts`, `useBuyPoints.test.ts`. Landing: `reviewerLegalContent.test.ts`. QA doc: steps 12 and 13 of `docs/qa/reviewer-admob-earn-device-script.md` are 16+ and are replaced by D2–D7 and D11 below.

## 6. Device script (after API deploy + both OTAs)

Setup: the iOS simulator (signed sim build, see memory) and one Android phone on the Internal testing build. Confirm on both that the OTA update id matches the release. Reviewer prod data is disposable, so test against prod reviewer-api. Use fresh `+age…` email aliases per run. Both phones are AdMob test devices; never tap inside an ad. Accounts: **U** (Nov 2015, made in D3), **T** (Nov 2013, made in D2), **L** (an existing pre-deploy account).

Ad flags (D8, D9): on the iOS sim, capture with Proxyman/Charles on the Mac and note the query of the `googleads.g.doubleclick.net` ad request: `tfcd`, `tfua` and the max-rating parameter. On Android, use `adb shell setprop log.tag.Ads VERBOSE` + `adb logcat -s Ads`. If a release build logs no request parameters, write "not visible on device" and rely on A1–A8. Do not root or repackage.

| # | Steps | Expected | iOS sim | Android |
| :- | :- | :- | :- | :- |
| D1 | Settings: phone time zone Los Angeles, date +2 days. Keep this through D4. | (setup) | | |
| D2 | Create account tab: valid email/password, tap Create account. Try Continue with only Month set. Pick Nov 2013, Continue. | No age box on the tab. The dialog opens empty, Continue disabled until both are set. No tick for 2013. Account T made. | | |
| D3 | Sign out. New email, pick Nov 2015. Tick, untick, switch to 2013, back to 2015. Tick, Continue. | The tick appears for 2015, hides for 2013, and comes back unticked. Continue disabled until ticked. Account U made. | | |
| D4 | Sign out. New email, Dec 2015, Continue. Then tap Create account, Google and Apple again. Kill the app, reopen, try Create account. | Refusal "for ages 11 and up", fields cleared, no account. Same refusal without the dialog until the restart, and the dialog again after it. Log in with T via Google/Apple still works (Q1). | | |
| D5 | Airplane mode, fill the dialog, Continue. | Offline message, values kept, no account. | | |
| D6 | New Google identity (and native Apple on iOS) from the Log in tab. Then Cancel once, and repeat to completion with Nov 2015 + tick. Then sign in with L and with T. | The dialog after the provider sheet. Cancel = nothing made. Continue finishes **without** a second Google/Apple sheet. L and T are never asked. | | |
| D7 | Android only: Apple (web) with a new Apple ID, then the age dialog, Continue. Repeat, but leave the dialog open more than 10 minutes, then Continue. | One trip to Apple's page, then the account is made. After the wait: a clear "start again" message, no account. | n/a | |
| D8 | As U: Points → Earn → Watch an ad. Capture the request. | `tfcd=1`, `tfua=1`, rating G (Android) / PG (iOS). No ATT prompt. | | |
| D9 | Hand-over U → T on the same phone with no restart, Watch an ad. Hand-over back to U, Watch. | T: `tfcd=0`/`tfua=0`, G Android / T iOS. U again: child flags. | | |
| D10 | As U, open Buy from the Points tab, Earn, Send and the not-enough-points sheet. Not now, then reopen, then Continue. Android back on the gate. As T, open Buy. | The gate every time for U. Not now goes back. Continue shows packs with "Points are not real money" above Buy. T: no gate, the note shows. Back leaves Buy. Do not complete a purchase unless on a license tester. | | |
| D11 | VoiceOver (sim: Accessibility Inspector) / TalkBack on the dialog and the gate. Largest text on a small phone. | Month, Year and tick are read with labels and checked state. The refusal is announced. Nothing clipped; Continue reachable. | | |
| D12 | Delete U in the app. On the server: `php artisan tinker` → `User::find(<id>)`. | null; the admin lookup finds nothing. | | |
| D13 | gradely.ph Reviewer privacy, terms, delete-account. | New age section, the birth month/year item, new date, no "16". | (web) | |
| D14 | On a phone still on the pre-OTA build (before updating it): email sign-up, then a new Google identity. | A sign-up error with no crash and no account. "One more thing" loops but Cancel works. Then update and redo: works. | | |

Record the build, OTA ids, OS versions, and for D8/D9 the raw ad-request query or "not visible on device".
