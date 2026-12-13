# Reviewer UI cleanup: bottom content, repeated buttons, Settings

Status: **DRAFT for Ed (13 Dec 2026).** Owner: ui-ux-designer. Builder: mobile-react-native (U-1 to U-15, U-17), backend-laravel (U-16). Product code untouched by this spec's author.
Ask (Ed, 13 Dec, Android, production build 1.1): "easy to understand and easy to use". Rule: the Reviewer UI matches gradely-app (same components, padding, headers, rows, sections).

Method: read the code of both apps. Not run on a device, so every "hidden" finding below is from the layout code and needs the device check in U-6 before it is called fixed. Things I did **not** open are listed under "Unverified" at the end; the builder checks them first.

Constraints kept: per-screen SQLite reads, no schema change, UI-only except the one endpoint Ed asked for (U-16), user controls every setting, tour only points. Anything touching `src/db` needs Ed's OK (see U-11).

---

## 0. How insets work today (why things hide)

- `src/components/Screen.tsx:64-65`: the column gets `paddingBottom: bottom` from `useSystemInsets()` (`src/layout/useLayout.ts:94-97`), **Android only** (iOS returns 0), and none inside tabs (the `TabBar` pads itself, `TabBar.tsx:43`). gradely-app's `Screen.tsx` is identical.
- Consequence 1: **in-flow** footers on pushed screens are fine on Android (inset + `space.footerBottom`).
- Consequence 2: **absolutely positioned** children ignore a parent's padding (Screen's own comment says so). So anything with `position: 'absolute'; bottom: N` sits N dp above the *screen* edge, under the Android navigation bar (up to 48 dp with 3 buttons, 16 to 24 dp gesture strip). This is Ed's "Add question" bug.
- Consequence 3: `Modal` content is its own window, outside `Screen`; it gets no inset.
- Consequence 4: on **iOS** nothing adds the home-indicator inset (0), and `space.footerBottom` is 12 (`src/theme/theme.ts:100-103`; its comment is only true on Android). gradely-app's footers use 26 to 30 for this (`gradely-app/app/settings/feedback.tsx:392`). So every iOS footer button sits about 12 pt above the bottom edge, inside the 34 pt indicator zone.

---

## 1. Tasks: bottom content (Ed's point 1)

### U-1 Theme: one footer gap for both platforms
File: `src/theme/theme.ts:99-103` (`space.footerBottom`), `src/layout/useLayout.ts`.
Change:
- `footerBottom: Platform.OS === 'ios' ? 26 : 12` (theme.ts already imports `Platform`). Android keeps 12 because `Screen` adds the real inset; iOS gets what gradely-app's footers use. Rewrite the comment to say exactly that.
- Add to `useLayout.ts`: `useFloatingBottom()` = `useSystemInsets().bottom + space.footerBottom + 8`. The single place any floating (absolute) element takes its bottom offset from. Doc comment: "Absolute children ignore Screen's padding."
Done when: every pinned footer in the app (list in section 1.2) shows its button at least 26 pt (iOS) / inset+12 dp (Android) above the bottom edge; `npm run typecheck` and `npm test` pass; no screen sets its own bottom number for a footer.

### U-2 "Add question" and the undo toast (the reported bug)
Files: `src/features/questions/components/AddQuestionButton.tsx:28` (`bottom: 24`), `src/features/questions/components/QuestionUndoToast.tsx:25` (`bottom: 24`), `app/topic/[id]/index.tsx:174` (`listContent paddingBottom: 120`).
Change: both components take `bottom` from `useFloatingBottom()` (U-1) instead of 24. Keep the list's `paddingBottom` at 120 (button 56 + gap + room; the inset is already outside the list because Screen pads), so the last question row can always scroll clear of the button.
Fix is deliberately *not* a new pinned footer: the floating button is the gradely-app-style "add" for a long list and the tour (`topic.addQuestion`, `steps.ts:101`) already points at it.
Done when (Android 3-button, Android gesture, iPhone with home indicator): the whole "Add question" pill and the Undo toast are fully above the system bar; last question row scrolls fully clear of the pill; the tour ring still lands on the pill; large text (200%) does not push the pill off screen.

### U-3 Topic picker modal (exam/new, "Change")
File: `src/features/exams/components/TopicPickerModal.tsx:27` (`<Modal ... presentationStyle="pageSheet">`), styles at `:58` (header, no top inset) and `:64` (`list padding: gutter`, no bottom inset).
Change: add `statusBarTranslucent navigationBarTranslucent` (as `AnchoredMenu.tsx:55` does), pad the header by `useSystemInsets().top` and the list's bottom by `useSystemInsets().bottom + space.gutter`. If the insets read 0 inside the Modal, wrap its content in its own `SafeAreaProvider` the way `DummyAdScreen.tsx:3,41` does. iOS pageSheet needs no change.
Done when: on Android the title and close button are below the status bar and the last topic row is fully tappable above the navigation bar, with the search keyboard open and closed.

### U-4 Points history: double bottom padding on Android
File: `app/points/history.tsx:31,85`. `TablePager` gets `paddingBottom: Math.max(bottom, 8)` from raw `useSafeAreaInsets()` on top of what `Screen` already adds, so Android shows inset twice and iOS is right.
Change: drop `useSafeAreaInsets`; pass `paddingBottom: space.footerBottom` (U-1 gives iOS 26, Android 12 + Screen's inset).
Done when: pager sits the same distance from the bottom as footers on other pushed screens, on both platforms.

### U-5 Bottom sheets on iOS
File: `src/components/Sheet.tsx:49,108` (`paddingBottom: bottom`, Android only). Sheets set their own `paddingBottom` 16 to 22: `NotEnoughPointsSheet.tsx:52`, `OfflineChargeSheet.tsx:57`, `QuestionMapSheet.tsx:58`, `AdExplainerBody.tsx:51`, `WhyAdPointsSheet.tsx:27`.
Change: in `Sheet.tsx` use `useSafeAreaInsets().bottom` on iOS as well (keep `useSystemInsets` for Android) so the sheet's last button clears the indicator. No change to the sheets.
Done when: the last button of each sheet is fully above the home indicator on an iPhone with a home bar. (iOS only; Android already right. gradely-app's `Sheet.tsx` has the same gap, so tell the gradely-app owner; do not edit it here.)

### 1.2 Checked, no change needed (so nobody re-audits them)
- **Tab screens** (`app/(tabs)/index.tsx:84`, `points.tsx:69`, `topics.tsx:91`, `exams` via `ExamsListBody.tsx:86`, `progress` via `WeakSpotsView.tsx:70`): the tab bar is in flow below the content and pads itself; content `paddingBottom` 24 to 32 is enough.
- **Pushed screens with an in-flow footer**, all using `space.footerBottom` and fixed by U-1: `app/question/[id].tsx:93`, `CreateExamFooter.tsx:52`, `ExamDetailFooter.tsx:48`, `ResultsFooter.tsx:63`, `TakeFooter.tsx:29`, `FlashcardSetup.tsx:82`, `FlashcardEnd.tsx:78`, `BuyPointsFooter.tsx:19`, `EarnFooter.tsx:45`, `SendFormStep.tsx:113`, `SendConfirmStep.tsx:93`, `SendDoneStep.tsx:53`.
- **Pushed screens that scroll only** (Screen pads): `settings/*`, `backup.tsx:58`, `guide.tsx:28`, `ImportQuestionsContent.tsx:80` (48), `ExamDetailReady.tsx:75`, `ResultsList.tsx:40`.
- `app/settings/profile.tsx:158` footer `paddingBottom: 26` hard-coded: replace with `space.footerBottom` (otherwise it is 26 + inset on Android, taller than the rest). One-line change, part of U-1.
- `app/onboarding.tsx:52` handles its own inset (`Math.max(30, insets.bottom + 12)`), not inside `Screen`: fine.
- Centered dialogs have no bottom content: `ConfirmDeleteModal.tsx:82`, `EditorDialog.tsx:59`, `ComboBox.tsx:162`, `AgeConfirmationDialog.tsx:15`, `NoticeModal.tsx:42`.

### U-6 Device check (Android, before and after U-1 to U-5)
Run on one Android phone with 3-button navigation and one with gesture navigation, plus one iPhone, at default and 200% text. For each screen, with the keyboard closed and open where a field exists, confirm the last control is fully visible and tappable:
topic screen (Add question, Undo), question editor (Done), New exam (Create & start), exam detail (Start/Retake + flashcards), results (three retake buttons), take exam (Previous/Next), flashcard setup and end, buy points, earn, send points (three steps), points history, topic picker, import questions (paste field and Import button), profile (Save), every new screen below.
Known doubt: `KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}` (used at `question/[id].tsx:64`, `exam/new.tsx:67`, `buy.tsx:46`, `profile.tsx:29`, `SendFormStep.tsx:51`, `TakeExamSession.tsx:48`) relies on Android resizing the window. With edge-to-edge that is not guaranteed. If a field is covered on a device, use `behavior="padding"` on Android for that screen and report it; do not change all of them blind. `ImportQuestionsContent.tsx:47` uses `automaticallyAdjustKeyboardInsets` (iOS only): check the paste field on Android first.
Done when: a pass table (screen x device) is added to the PR with no cell failing.

---

## 2. Tasks: repeated buttons (Ed's point 2)

Rule applied (Ed): keep the in-content or footer primary action; header actions only for secondary things. gradely-app keeps its "+ New" pill in the header and its empty state names the pill ("Tap + Class") instead of repeating it; here the empty button is the stronger cue for a first-time student, so the empty state keeps the button and the header pill steps aside.

### U-7 Topics and Exams tabs: two "New ..." buttons when the list is empty
- `app/(tabs)/topics.tsx:46-50` header "New topic" pill and `:59-61` empty-state "New topic" pill.
- `app/(tabs)/exams.tsx:23-27` header "New exam" pill and `src/features/exams/components/NoExamsYet.tsx:16-18` empty-state "New exam" pill.
Keep: the empty-state button (one primary action in the content). Header pill shows only once the list has at least one row (`list.hasNoTopics` / `list.hasNoExams` false and status ready). While loading or on error show no pill either (an error screen already has "Try again").
The tour already has both ids (`topics.new` / `topics.emptyNew`, `exams.new` / `exams.emptyNew`, `steps.ts:23,29,86,99,125,138`), so no tour change; check the steps whose `fallback` points at the empty id still land.
Done when: an empty Topics tab and an empty Exams tab each show exactly one New button; a tab with rows shows only the header pill; no layout jump of the header title when the pill appears (reserve the header's action height).

### U-8 Results: delete-exam trash beside Done
`src/features/exams/components/ResultsHeader.tsx:37-39` (trash icon), `app/exam/[id]/results.tsx:63,80-88`. Deleting the exam is already in the exam detail's ⋮ menu (`ExamDetailHeader.tsx:19-24`). A bare destructive icon next to Done on the score screen is easy to hit by mistake and is the same action one screen up.
Change: remove the trash, the `onDelete` prop, the `ConfirmDeleteModal`, the delete failure note (`results.tsx:65-69`) and `isDeleteOpen`/`deleteExam`/`hasDeleteFailed` from `useResults` if nothing else uses them (grep first; keep `buildDeleteExamWarning` for the detail screen). Results keeps Done (header) and the three retake buttons (footer).
Done when: Results has no delete control; exam detail ⋮ still deletes with its warning; tests for the removed hook members are updated, not skipped.

### U-9 New exam: price shown more than once (verify, then trim)
`src/features/exams/components/ExamCostStrip.tsx` (not opened by me), `CreateExamFooter.tsx:28-45` ("Balance after a → b" plus a price pill on the button).
If the strip repeats the cost or the balance that the footer already shows, keep the footer (it is the primary action and carries the price, as gradely-app's priced buttons do) and cut the strip to the item count line ("12 items"). If it shows something different (for example items x 0.25), leave it and write "no change" in the PR.
Done when: cost and balance each appear once on the screen.

### 2.1 Considered and kept (not redundant)
- Settings "Points & history" (`settings/index.tsx:59`), the Points tab and the header points pill: three doors to one place, but each shows the balance, and gradely-app has the same account-card row. Keep.
- Question editor: Back (header) and Done (footer) both leave (`question/[id].tsx:49,63,82`). Keep both; check Back also flushes the autosave (`useQuestionEditor`), otherwise a quick Back loses the last keystrokes. Report if not.
- Topic empty state "Import from Excel" (`TopicListEmpty.tsx:46`) next to the ⋮ menu's Import: the menu is the secondary path; keep.
- Home New exam / New topic cards vs the tab pills: different screens.
- "How to use the Reviewer" in From Gradely and the Help section: this one **was** a duplicate-to-be; handled by moving it (U-10).

---

## 3. Settings (Ed's point 3)

### Full section order (Reviewer Settings)
```text
Header          BackBar "Back", eyebrow ACCOUNT, title "Settings"       (unchanged)
Profile card    name, email                                             (unchanged)
Account group   Points & history  (value: balance)                      (unchanged)
Eyebrow         SETTINGS
 1 Notifications   Low points alert, Alert me below, Exam reminders     (unchanged)
 2 Study goals     Exam date, Daily goal, Show streak, Daily reminder   (unchanged)
 3 Your data       Backup and restore | Data summary | Ad privacy choices (only when it shows)
 4 Help and feedback  Take the tour | How to use the Reviewer | FAQ, terms and privacy | Fix a problem | Send feedback
 5 App             What's new  (value v1.1)
Dev switches    DevOfflineSwitch, DevAdSwitch  (dev builds only, unchanged)
Rule + Logout   (unchanged); NO version line under it
```
Same folded `SettingsSection` cards as gradely-app. gradely-app's own order is From Gradely, Gradebook, Notifications, Your data, Help and feedback, App; the Reviewer matches it from Notifications down.

Decision: **From Gradely is removed.** With "How to use the Reviewer" moved out it would hold one row (Take the tour), and a folded group of one row costs a tap for nothing. The tour moves to the top of Help and feedback, so learning stays in one place (tour first, then the written guide). Trade-off: the brand tile group is gone; Ed can ask for it back if he wants the tile. "How to use the Reviewer" moves to Help because gradely-app keeps its guide there (`gradely-app/app/settings/index.tsx:311-316`).

### U-10 Restructure `app/settings/index.tsx`
Files: `app/settings/index.tsx:13,16,65,80,110` (From Gradely import and use, `INSTALLED_APP_VERSION` import, the `version` Text and its style), `src/features/account/components/settings/FromGradelySection.tsx` (delete; update its test), `src/features/backup/components/BackupSettingsSection.tsx` (becomes `YourDataSection.tsx`), new `HelpSection.tsx` and `AppSection.tsx` beside `SettingsSection.tsx`.
Change:
- Remove `<FromGradelySection />` and the `Gradely Reviewer · v{...}` Text at `:80` with its `styles.version` and the unused import.
- `YourDataSection`: rows Backup and restore (as now), **Data summary** (icon `data`, value `"{topics} · {questions} · {exams}"` like gradely-app's `settings/index.tsx:169`, from U-11's read; shows nothing until read, never blocks the screen), then Ad privacy choices when `isEarnPointsOn && adPrivacy.isRequired` (as now). Group summary: "Backup, data summary" and "Backup, data summary, privacy" when the third row shows. Keep `TourTarget id="settings.backup"` wrapper in `index.tsx:68`.
- `HelpSection` (`icon="chat"`, title "Help and feedback", summary "Tour, guide, FAQ, fixes, feedback"): rows `tour` Take the tour (hint `{TOUR_LENGTH} steps, about {TOUR_MINUTES} minutes`, `useTakeTheTour`), `guide` How to use the Reviewer (hint `{GUIDE_STEP_COUNT} steps, by part`), `faq` FAQ, terms and privacy, `warning` Fix a problem (hint "Sign-in, backup, points, updates"), `chat` Send feedback (hint "An idea, a problem or a question"). Icons exist in gradely-app's `Icon`; confirm they exist in the Reviewer's `Icon` and copy any that do not.
- `AppSection` (`icon="settings"`, title "App", summary `What's new · v{INSTALLED_APP_VERSION}`): one row `info` What's new, value `v{INSTALLED_APP_VERSION}` (gradely-app writes `v1.1`, so the same here; Ed's example "1.1" is the number).
- Place order exactly as the table above. Fix every text that names the old place: grep `From Gradely` in `app/settings/guide.tsx:21` ("Prefer to be shown? Settings → From Gradely → Take the tour." becomes "Settings → Help and feedback → Take the tour."), `src/features/guide/**`, `src/features/tour/**`, `ConfirmDeleteModal.tsx:125` (Settings → Your data → Backup and restore: stays right).
Done when: Settings shows the order above, no version line at the bottom, every moved row opens its screen, guide and tour text name Help and feedback, and `npm run lint typecheck test` pass.

### U-11 Data summary screen (read-only)
Route `app/settings/data-summary.tsx`; layout copies `gradely-app/app/settings/data-summary.tsx` (BackBar "Settings", eyebrow, 30 pt title, `Eyebrow` + `Card` + `Row` trailing numbers with `trailingTextColor={color.ink}`, `minHeight={50}`, `Divider`, one `Collapsible` with `StatBar`s, closing `InfoNote`). New shared component: port `StatBar` from `gradely-app/src/components/StatBar.tsx` (Reviewer does not have it); no new tokens.
**Needs Ed's OK:** this adds one read-only repository in `src/db/repositories` (no migration, no write). Reviewer rule is no new `src/db` without Ed's OK each time; Ed asked for the screen, so it is proposed here and the builder must not start the repository until the coordinator confirms.
What it counts (all `COUNT(*)` on existing tables from `src/db/migrations/001..006`; I did not open `001_initialSchema.ts`, so the builder confirms table and column names there and maps each line to a real table, dropping any line with no table):
```text
Eyebrow:  ON THIS PHONE · ~{size}        size = PRAGMA page_count * page_size, "KB" under 1 MB else "x.xx MB"
Title:    Data summary

YOUR STUDY MATERIAL
  Topics                                  count of topics
  Questions         [Collapsible]         subtitle "{n} in total", trailing text = the largest type, e.g. "12 multiple choice"
     bars (StatBar, label width 92):      one per question type in the table's type column
                                          (multiple choice, true or false, identification, essay, ...),
                                          fraction = type count / total, value label = count
EXAMS
  Exams                                   count of exams
  Attempts finished                       attempts with a finished state / submitted_at
  Attempts in progress                    attempts started and not finished
STUDY (only if its table exists and is cheap)
  Flashcards marked known / still learning
Closing InfoNote (icon info):
  "Your topics, questions and exams are saved on this phone only. Your account and points are on our server. Keep a backup."
```
The Questions row uses the same `Collapsible` pattern as gradely-app's "Scores" row (trailing text in `color.primary`). Bars never rely on color alone: each has its label and number.
States (per-screen read, `useScreenLog`-style as gradely-app): loading = skeleton card rows (same height 50), not a lone spinner; error = `EmptyStateWithAction` "Couldn't read your data" + Try again; empty phone = all rows show 0 and the note still shows (no special empty screen); works offline (SQLite only).
Done when: numbers match the Topics tab, topic screens and Exams tab on a seeded phone (dev seeders in `src/db/dev`), the row in Settings shows the same three numbers, and a repository test on `openMigratedMemoryDatabase()` covers counts with 0 and with data.

### U-12 What's new screen
Route `app/settings/whats-new.tsx`, layout copies `gradely-app/app/settings/whats-new.tsx` (BackBar "Settings", eyebrow `GRADELY REVIEWER · v{version}`, title "What's new", one `Card` per release: "Version x.y" left, date right, bullet notes).
**Source: bundled in the app**, `src/features/whatsNew/releases.ts`, an array `{ version, date: 'YYYY-MM-DD', notes: string[] }` newest first, with entries for **1.1** and **1.0**. Why: works offline with no loading state (the Reviewer is offline-first), no network call, no new endpoint, nothing to keep in sync with a website. Cost: a new entry needs an app release, which already holds because a store build is what changes the version; an OTA cannot add a note, which is acceptable. (gradely-app reads gradely.ph/updates.json; the Reviewer has no such list and should not grow one for two entries. Revisit if OTA-only notes become common.)
Add `releaseDate()` (port from `gradely-app/src/state/changelog.ts:120`) as a pure function with a test. Add a test that `releases[0].version === INSTALLED_APP_VERSION`, so a release cannot ship without its note.
Notes are drafted in the copy table and must be checked against what actually shipped in 1.0 and 1.1 (I do not have the release history; the coordinator or Ed confirms dates and wording).
States: no loading, no error; empty array shows "Updates to the Reviewer will be listed here." (only possible in a broken build).
Done when: opens from Settings → App → What's new offline in airplane mode, shows 1.1 then 1.0, with the same card look as gradely-app.

### U-13 Fix a problem (bundled, offline)
Route `app/settings/help.tsx`; port `gradely-app/src/features/help/{HelpTopicList,HelpTopicBody,HelpContactCard,helpTopics,openExternal}` into `src/features/help/` and rewrite `helpTopics` for the Reviewer (copywriter). Layout as gradely-app's `help.tsx`: BackBar "Settings", eyebrow `GRADELY REVIEWER · v{version}`, title "Fix a problem", folded topics, contact card last. Topic list (draft in copy table): sign-in and password, points not added after buying, exam charged but did not start, restore a backup, phone is slow or full, update the app, someone else's data on this phone (hand-over). Add `SUPPORT_EMAIL` to `src/config/site.ts` (same address gradely-app uses; confirm it is the right inbox for the Reviewer).
Done when: all topics expand, mail row opens the mail app or shows "No email app on this phone", works with no signal.

### U-14 FAQ, terms and privacy
Route `app/settings/faq.tsx`; layout copies `gradely-app/app/settings/faq.tsx` (header, `Eyebrow` with count, `FaqList` of `Collapsible` entries, "THE LEGAL BITS" card with Terms of service, Privacy policy, Contact support rows opening `TERMS_URL` / `PRIVACY_URL` from `src/config/site.ts:3-4` and the mail app). Sections: HOW IT WORKS, POINTS, PRIVACY, TERMS IN SHORT (entry list in the copy table; copywriter and legal-compliance write the answers; they must match the privacy page and the "Reviewer is 16+" rule). Static text, opens offline; the two web rows say so when offline ("Couldn't open the website. Check your connection.").
Done when: every entry expands and collapses, a screen reader reads question then answer, links open, and there is no sentence about ads unless `isEarnPointsOn` (as gradely-app gates its points text on `rewardsOn`).

### U-15 Send feedback screen
Route `app/settings/feedback.tsx`, ported from `gradely-app/app/settings/feedback.tsx` with these differences: `Segmented` kinds idea / problem / question (`FEEDBACK_KINDS`, `FEEDBACK_PROMPTS`, `FEEDBACK_MAX = 2000`, `deviceDetails`, `feedbackMailto` into `src/features/feedback/feedbackText.ts`, pure, tested); network through `requestResult` in a new `src/api/feedback.ts` (`sendFeedback`, CLAUDE.md API rule); sent state with "Thank you", reference line and "Back to Settings"; footer button "Send to Reviewer" pinned in flow with `space.footerBottom` (U-1) and `KeyboardAvoidingView`.
Reviewer specifics:
- Offline: what was written stays; the screen shows the offline note and "Or write from your email app instead" (mailto with the device line), same as gradely-app. Sending needs the internet.
- Draft: kept while the screen lives. gradely-app saves a draft in AsyncStorage; the Reviewer stores tokens only in SecureStore and has no new-table OK, so use AsyncStorage **only if `@react-native-async-storage/async-storage` is already a dependency**; otherwise keep the draft in component state and say so in the PR.
- Screenshot: gradely-app uses `expo-image-picker`. Include the optional screenshot **only if `expo-image-picker` is already installed** (a new native module means a new store build). If not, v1 ships without it; the API field stays optional.
- 429 (ten an hour per account): "Not sent yet" alert, text kept.
- Hint under the box says to leave out other people's names and personal details (gradely-app's "students' names and marks" is wrong here).
- Check whether `ReportAdLink` (`src/features/points/components/ReportAdLink.tsx`) already sends a report some other way; if it can open this screen with a prefilled kind "problem", do it, otherwise leave it.
Done when: a message sends and the reference shows; airplane mode keeps the text and offers the mail app; the Send button is disabled under 3 characters and while sending; focus/labels per accessibility list below.

### U-16 reviewer-api: POST /v1/feedback (backend-laravel)
Same contract as gradely-api's (`gradely-api/app/Http/Controllers/FeedbackController.php`, `Services/FeedbackService.php`, `Http/Requests/SendFeedbackRequest.php`, `Events/FeedbackSubmitted.php`, `Listeners/SendFeedbackToSupportInbox.php`, `Mail/FeedbackMail.php`, `DataTransferObjects/FeedbackData.php`; I read the app side and the file list, not the PHP, so mirror the PHP rules, not this summary):
- Auth: the Reviewer's bearer token. Route inside the authenticated group in `routes/api.php`, `throttle:feedback` = 10 per hour per account.
- Body: `kind` in `idea|problem|question`; `message` string, 3 to 2000 chars after trim; `screenshot` nullable base64 (JPEG or PNG, at most 4,000,000 chars); `device` object `{ appVersion, build?, os, osVersion?, model? }`.
- Response: `{ reference }` (short id the user sees), wrapped in the Reviewer API's usual envelope so `requestResult` unwraps it; 422 on validation, 429 on throttle with the same error codes gradely-api uses.
- Effects (CLAUDE.md senior standard): Form Request, thin controller, service, event after commit, queued listener, Mailable through Resend to the support inbox, Reply-To the user, the server adds the account's own details (name, email, User ID, app = "Reviewer"); subject prefix "Gradely Reviewer feedback". Never mail directly. No stored table needed (same as gradely-api); if the Reviewer API has none, none is added.
- Tests per layer plus a feature test for 401, 422, 429 and success.
Done when: the app's U-15 sends against the local docker stack and the email lands in the log/mail catcher with Reply-To set.

### U-17 Route registration and tour/guide text
`app/_layout.tsx:87-89`: register `settings/whats-new`, `settings/data-summary`, `settings/faq`, `settings/help`, `settings/feedback` (and the existing but unregistered `settings/backup`) with `animation: 'slide_from_right'`, inside the `signed_in` `Stack.Protected`, like `settings/guide`.
Update tour steps and guide text that mention Settings groups (see U-10 grep). If a tour step points at From Gradely by id, move it to the Help group.

### U-18 Tests and QA
Pure tests: `releases` order and `releaseDate`, feedback text and `feedbackMailto`, data-summary mapper, `useFloatingBottom`. Repository test for U-11. Update tests that import `FromGradelySection`. qa-tester then runs U-6's device matrix and the airplane-mode walk through every new screen.

### QA: manual device script (U-6 + U-18), written by qa-tester 13 Dec 2026

Automated (vitest, Node) covers the logic and the wiring; it cannot see real insets, the keyboard, font scaling, the mail app, the photo picker or a real send. Run this on a production-profile build against the local docker stack (never prod).

**Devices (one column each):** A1 = Android, 3-button navigation · A2 = Android, gesture navigation · I1 = iPhone with home indicator (Face ID model). **Text sizes:** default, then 200% (Android Settings → Display → Font size max + Display size max; iOS Settings → Accessibility → Display & Text Size → Larger Text max). Mark each cell Pass / Fail + screenshot.

**Test data:** account with 3 topics (one named `Señora Ñ 🌱`, one with 40+ questions of all four types), 5 exams (one finished, one in progress, one created offline and still charging), balance 142 points. A second account at its hourly feedback limit (send 10 feedbacks first, or lower the local throttle).

**Part 1: footers and floating buttons (U-1..U-5).** For each row: the last control is fully visible, not under the system bar or home indicator, and tappable on its first tap, with the keyboard closed, then open where there is a field.

| # | Screen and step | Expected | A1 | A2 | I1 |
| :- | :- | :- | :- | :- | :- |
| 1 | Topic with 40+ questions: scroll to the end | "Add question" pill fully above the nav bar / indicator; last row scrolls fully clear of the pill | | | |
| 2 | Same topic: delete a question | Undo toast fully above the bar, Undo tappable; tour step `topic.addQuestion` ring still lands on the pill | | | |
| 3 | Question editor: type in the last field | Done visible above the keyboard and above the bar | | | |
| 4 | New exam: open "Change" topic picker, search with keyboard open and closed | Title and close below the status bar; last topic row tappable above the nav bar | | | |
| 5 | New exam footer (Create & start) | Button ≥ inset + 12 (Android) / ≥ 26 pt (iOS) above the edge; price shown once (on the button), balance once ("Balance after"); strip says only "{n} items" | | | |
| 6 | Exam detail, Results (three retake buttons, Done in header, **no trash icon**), Take exam (Previous/Next), Flashcard setup and end | Every footer button fully tappable | | | |
| 7 | Buy points, Earn, Send points (three steps), Points history pager | Same gap as other footers; pager not double-padded on Android | | | |
| 8 | Import questions: paste field + Import button | Field not covered by the keyboard on Android (`automaticallyAdjustKeyboardInsets` is iOS only) | | | |
| 9 | Profile: Save; every bottom sheet (Not enough points, Offline charge, Question map) | Last button above the home indicator on iPhone | | | |
| 10 | Exam detail ⋮ → Delete | Warning shows; delete works; this is the only place to delete an exam | | | |

**Part 2: Settings and the new screens.**

| # | Step | Expected | A1 | A2 | I1 |
| :- | :- | :- | :- | :- | :- |
| 11 | Open Settings | Order: profile card, Points & history, SETTINGS: From Gradely, Low points alert, Study goals, Your data, Help and feedback, App, then Logout; no "Gradely Reviewer · v…" line | | | |
| 12 | Fold summaries | Your data "Backup, data summary"; Help and feedback "Guide, FAQ, fixes, feedback"; App "What's new · v1.1" | | | |
| 13 | Your data → Data summary row | Value "3 · 42 · 5"-style, matching the Topics tab count, the sum of topic question counts and the Exams tab; TalkBack/VoiceOver reads "Data summary, 3 topics, 42 questions, 5 exams" | | | |
| 14 | Open Data summary | Skeleton rows then numbers; eyebrow "ON THIS PHONE · ~… KB"; Questions folds open to four bars each with label and number; note at the end | | | |
| 15 | Delete a topic, go back to Data summary | Topics and Questions drop; Exams unchanged | | | |
| 16 | App → What's new | Eyebrow "GRADELY REVIEWER · v1.1"; cards 1.1 (13 Dec 2026) then 1.0 (no date); screen reader reads "What's new, version 1.1" on the row | | | |
| 17 | Help and feedback rows | Guide, FAQ, Fix a problem, Send feedback each open; From Gradely → Take the tour still starts the tour | | | |
| 18 | Fix a problem → Email support; FAQ → Contact support | Mail app opens with support@gradely.ph; on a phone with no mail app: "No email app on this phone…" | | | |

**Part 3: airplane mode walk.** Turn airplane mode on after sign-in.

| # | Step | Expected | A1 | A2 | I1 |
| :- | :- | :- | :- | :- | :- |
| 19 | Open What's new, Data summary, FAQ (expand every entry), Fix a problem (expand every topic), guide, tour | All open and work with no spinner and no error | | | |
| 20 | FAQ → Terms of service / Privacy policy | "Could not open the website. Check your internet and try again." (or the browser's own offline page) | | | |
| 21 | Send feedback: kind "A problem", type `Hindi gumana ang timer, Señora 🙏`, tap Send | Spinner, then "You are offline" note (TalkBack/VoiceOver announces it); text still in the box; "Or write from your email app instead" shows | | | |
| 22 | Tap "Or write from your email app instead" | Mail draft to support@gradely.ph, subject "Gradely Reviewer feedback: a problem", body = the text + "—" + "Gradely Reviewer 1.1 · Android 16 · Pixel 8" (or iOS line) | | | |
| 23 | Airplane mode off, tap Send again | "Thank you", "Reference RF-…", email line; "Back to Settings" returns to Settings; email lands in the local mail log with Reply-To the account | | | |

**Part 4: Send feedback edge cases (online).**

| # | Step | Expected | A1 | A2 | I1 |
| :- | :- | :- | :- | :- | :- |
| 24 | Empty box, two letters, three spaces | Send disabled; 3 letters enables it | | | |
| 25 | Paste 2,100 characters | Box stops at 2000; counter "2000 of 2000" | | | |
| 26 | Double-tap Send fast | Exactly one email arrives | | | |
| 27 | Add a screenshot (a real phone screenshot) | "Screenshot added" with thumbnail; send succeeds and the email has the picture | | | |
| 28 | Add a large camera photo (12 MP+, also a HEIC on iPhone) | Either accepted and sent, or "That picture is too large · Choose a screenshot, not a camera photo." Never a crash or a "busy" alert | | | |
| 29 | Photo permission denied / limited (iOS "Selected photos") | Picker still works for allowed photos, or "Could not add the screenshot"; no crash | | | |
| 30 | Account at its hourly limit: send | "Not sent yet · You have sent several messages in the last hour…"; text kept | | | |
| 31 | Stop the queue/mail on the local stack so the API answers 503: send | "Not sent yet · Our server is busy…"; text kept; resend after restart works | | | |
| 32 | Leave the screen while the send spinner shows (Android back button / swipe back) | No crash, no alert on the next screen | | | |
| 33 | Kill the app mid-send, reopen | No draft is restored (by design); no duplicate email beyond the one possibly sent | | | |
| 34 | At 200% text | Kind control wraps, counter stays readable (capped 1.4x), Send button and mail link above the keyboard and the bar | | | |
| 35 | TalkBack / VoiceOver | Kinds read as a radio group; box read with its prompt ("What went wrong?"); Send reads "Sending" and busy while out; Thank you read as a heading | | | |

---

## 4. Accessibility and states (applies to every new screen)
- BackBar label "Settings" (hit target 44 pt, existing component). Title has `accessibilityRole="header"`.
- Rows: reuse `Row` (`minHeight` 50 to 52), chevron decorative, value read after the label ("What's new, version 1.1").
- Data summary: every number has its label in the same element; bars are not the only carrier of the number.
- Feedback: the message box is labelled by the prompt text (as gradely-app: `accessibilityLabelledBy`), the kind control is a radio group, the character count is capped at 1.4x font scale, the offline note is a polite live region, the Send button reports `busy` and `disabled`.
- Large text: row values wrap under the title at `LARGE_TEXT` (existing `Row` behavior); check the new Help hints at 200%.
- Contrast: only existing tokens are used (`ink`, `inkMuted`, `primary`, `clay`, `clayTint`), so the pairs already pass; the clay "offline" note is the same pair gradely-app ships.
- Reduce motion: nothing new animates; the Collapsible uses the existing animation.
- Offline: What's new, Data summary, FAQ, Fix a problem, guide, tour work fully; Send feedback needs the internet and says so; web links say so when they fail.

## 5. Copy (draft) — a copywriter will polish

| Where | Text |
| :- | :- |
| Settings group: Your data summary | "Backup, data summary" · with privacy row: "Backup, data summary, privacy" |
| Row: Data summary | label "Data summary" · value "3 · 42 · 5" |
| Settings group: Help and feedback | title "Help and feedback" · summary "Tour, guide, FAQ, fixes, feedback" |
| Row: tour | "Take the tour" · hint "{n} steps, about {m} minutes" |
| Row: guide | "How to use the Reviewer" · hint "{n} steps, by part" |
| Row: FAQ | "FAQ, terms and privacy" |
| Row: fixes | "Fix a problem" · hint "Sign-in, backup, points, updates" |
| Row: feedback | "Send feedback" · hint "An idea, a problem or a question" |
| Settings group: App | title "App" · summary "What's new · v1.1" |
| Row: What's new | "What's new" · value "v1.1" |
| Data summary eyebrow | "ON THIS PHONE · ~120 KB" |
| Data summary title | "Data summary" |
| Data summary sections | "YOUR STUDY MATERIAL" · "EXAMS" |
| Data summary rows | "Topics" · "Questions" (subtitle "{n} in total") · "Exams" · "Attempts finished" · "Attempts in progress" |
| Data summary note | "Your topics, questions and exams are saved on this phone only. Your account and points are on our server. Keep a backup." |
| Data summary error | title "Couldn't read your data" · "Something went wrong reading this phone." · button "Try again" |
| What's new eyebrow / title | "GRADELY REVIEWER · v1.1" / "What's new" |
| What's new empty | "Updates to the Reviewer will be listed here." |
| What's new 1.1 notes (check against what shipped) | "Weak spots shows the questions you miss most." · "Study goals: set an exam date, a daily goal and a daily reminder." · "Back up and restore from Settings, with a backup before big deletes." · "Fixes and smaller screens that are easier to read." |
| What's new 1.0 notes (check against what shipped) | "Write your own topics and questions, with no internet needed." · "Import questions from an Excel sheet." · "Make exams from a topic and see your scores." · "Study with flashcards." · "Points pay for exams: buy a pack and send points to a friend." |
| Fix a problem eyebrow / title | "GRADELY REVIEWER · v1.1" / "Fix a problem" |
| Fix a problem topics (titles) | "I can't sign in" · "My points did not show up" · "I was charged but the exam did not start" · "Restore my topics on a new phone" · "The app is slow or my phone is full" · "The app asks me to update" · "Another person's topics are on this phone" |
| Contact card | "Still stuck? Write to us" · button "Email support" · fallback "No email app on this phone. Write to support@gradely.ph from any email app." |
| FAQ eyebrow / title | "GRADELY REVIEWER · v1.1" / "FAQ, terms and privacy" |
| FAQ sections | "HOW IT WORKS" · "POINTS" · "PRIVACY" · "TERMS IN SHORT" · "THE LEGAL BITS" |
| FAQ questions (answers by copywriter) | How do exams work and what do they cost? · Does the Reviewer work without internet? · What happens if I lose my phone? · How do I move my topics to a new phone? · Do points expire? · Why can't I send points I earned? (only if Earn is on) · Where is my data stored? · What leaves my phone? · Can I delete my account? · Who is the Reviewer for? (16 and up) · What am I responsible for? · What can I not do? |
| FAQ legal rows | "Terms of service" · "Privacy policy" · "Contact support" |
| FAQ web link error | "Couldn't open the website. Check your connection and try again." |
| Feedback eyebrow / title / intro | "HELP AND FEEDBACK" / "Send feedback" / "Tell us what would make the Reviewer better, or what went wrong." |
| Feedback kind label + kinds | "WHAT IS IT ABOUT?" · "An idea" · "A problem" · "A question" |
| Feedback prompts | "WHAT WOULD HELP?" · "WHAT WENT WRONG?" · "WHAT WOULD YOU LIKE TO KNOW?" |
| Feedback placeholder / hint | "Write it the way you would say it." / "Please leave out other people's names and personal details." |
| Feedback screenshot (if kept) | "Add a screenshot (optional)" · "Screenshot added" · remove label "Remove the screenshot" |
| Feedback reply line | "We reply to {email}" |
| Feedback send / busy | "Send to Reviewer" · button shows a spinner |
| Feedback offline | "You are offline" · "Sending needs internet. What you wrote is kept on this phone; tap Send when you are back online." · link "Or write from your email app instead" |
| Feedback throttled | "Not sent yet" · "You have sent us several messages in the last hour. What you wrote is kept here; try again later." |
| Feedback too-large picture | "That picture is too large" · "Choose a screenshot rather than a camera photo." |
| Feedback sent | "Thank you" · "Your message reached the Reviewer team. If it needs an answer, we will write to {email}." · "Reference {ref}" · "We read every one" · button "Back to Settings" |
| Empty Topics tab (two rows, 14 Dec) | "No topics yet" · "A topic is a set of your questions." / "It is free and stays on this phone." · button "New topic" |
| Empty Exams tab | existing `EXAMS_EMPTY_TITLE` / `EXAMS_EMPTY_BODY` · button "New exam" |
| Guide footer | "Prefer to be shown? Settings → Help and feedback → Take the tour." |

## 6. Decisions for Ed (each has a default; the builder uses the default unless told otherwise)
1. From Gradely group removed, tour moves into Help and feedback (default yes).
2. Empty tab: keep the in-content New button, hide the header pill until there is a row (default yes; gradely-app instead keeps the header pill always).
3. What's new bundled in the app, not read from the website (default yes).
4. Data summary read repository in `src/db` (needs Ed's explicit OK before U-11 starts).
5. Results loses its delete trash; delete stays on the exam's ⋮ (default yes).
6. What's new value shows "v1.1" like gradely-app (Ed's example said "1.1").

## 7. Unverified (builder checks first)
`001_initialSchema.ts` table and column names and question types; `ExamCostStrip.tsx` content; whether `@react-native-async-storage/async-storage` and `expo-image-picker` are installed; the Reviewer `Icon` set against `tour`, `guide`, `faq`, `warning`, `chat`, `info`, `settings`, `data`; the PHP rules of gradely-api's feedback request and its response envelope; whether Back in the question editor flushes autosave; release dates and true 1.0 / 1.1 contents; the support inbox address for the Reviewer.

## Progress log
- [ui-ux-designer] UI/UX spec for U-1 to U-18 written (13 Dec 2026); no product code touched.
- [mobile-react-native] U-1..U-5, U-7, U-8, U-9 done (13 Dec 2026); useFloatingBottom test added; phase 2 (U-10..U-17) not started.
- [copywriter] section 5b final copy (settings rows, What's new 1.0 and 1.1, Fix a problem, FAQ, feedback) done (13 Dec 2026); release dates TBD.
- [copywriter] empty-state descriptions on Topics, Exams and Progress rewritten as two rows (14 Dec 2026).
- [mobile-react-native] U-10..U-15, U-17 done (13 Dec 2026): Settings restructure (Your data + Data summary, Help and feedback, App), Data summary, What's new, Fix a problem, FAQ, Send feedback, routes registered; typecheck, lint (0 errors) and vitest (349 files, 3486 tests) green; not run on a device.
- [legal-compliance] Send feedback privacy text done (13 Dec 2026): gradely-landing/lib/reviewerLegalContent.ts updated (new "Sending us feedback" section, collect/leave-the-phone/processors/retention/summary lines); landing vitest not run (no shell in this session); FAQ "What leaves my phone?" needs a feedback line (copywriter + mobile).

---

## Decisions (orchestrator, 13 Dec 2026): FINAL, these override the text above

1. **Keep "From Gradely".** Ed asked for it on 12 Dec. It holds "Take the tour", like gradely-app. "How to use the Reviewer" moves to Help and feedback, where gradely-app keeps its guide.
2. **Help and feedback order:**
   1. How to use the Reviewer
   2. FAQ, terms and privacy
   3. Fix a problem
   4. Send feedback
3. **Settings order:**
   1. Profile card and Points & history
   2. From Gradely
   3. Notifications (low points)
   4. Study goals
   5. Your data: Backup and restore, Data summary, Ad privacy choices when shown
   6. Help and feedback
   7. App: What's new, with the version as its value
   8. Log out

   The "Gradely Reviewer v…" footer goes.
4. **Data summary (U-11) is approved.** Ed asked for it on 13 Dec. It adds read-only count queries in src/db/repositories, with no schema change and no new migration.
5. **Send feedback:** port gradely-app's screen to the reviewer-api `POST /v1/feedback` contract (kind idea|problem|question; message 3–2000; optional screenshot as base64 ≤3 MB through expo-image-picker, which is already installed; device {appVersion, build, os, osVersion, model}). The 200 response is `result.reference` ("RF-…"). Errors are 422 `validation_failed` with errors.{field}, 401, 429 with Retry-After, and 503, which keeps the text so the user can resend.
   - Don't add AsyncStorage: no draft is saved across launches. The text stays in the screen state on failure.
6. **What's new:** bundled notes. The copywriter writes the 1.0 and 1.1 entries from git history.

---

## 5b. Copy (final)

Status: final copy, written 13 Dec 2026 by the copywriter. It follows the FINAL decisions block above, so it **replaces section 5** wherever the two differ. Paste it as is. Rules applied: sign in (not log in), phone, internet, back up (verb) and backup (noun), points ("1 point" only for exactly 1), no contractions in the app except "I'm 16 or older" and the words already in the existing screens, no em dashes. Support address: `support@gradely.ph` (the same as `gradely-app/src/config/site.ts` `SUPPORT_EMAIL` and as the Reviewer privacy and terms pages). Items marked **(Earn on only)** must be hidden when `isEarnPointsOn` is false.

### 5b.1 Settings and screens (replaces the section 5 table)

| Key | Text |
| :- | :- |
| settings.from.* | From Gradely group: unchanged. It still holds "Take the tour" (hint "{TOUR_LENGTH} steps, about {TOUR_MINUTES} minutes"). |
| settings.data.summary | "Backup, data summary" · when Ad privacy choices shows: "Backup, data summary, privacy" |
| settings.data.backup | "Backup and restore" (unchanged) |
| settings.data.summaryRow | label "Data summary" · value "{topics} · {questions} · {exams}", for example "3 · 42 · 5" · screen reader: "3 topics, 42 questions, 5 exams" · value stays empty until the read finishes |
| settings.data.adPrivacy | "Ad privacy choices" (unchanged, **Earn on only**) |
| settings.help.title | "Help and feedback" |
| settings.help.summary | "Guide, FAQ, fixes, feedback" |
| settings.help.guide | "How to use the Reviewer" · hint "{GUIDE_STEP_COUNT} steps in {GUIDE_PARTS.length} parts" |
| settings.help.faq | "FAQ, terms and privacy" · hint "Answers, terms and privacy policy" |
| settings.help.fix | "Fix a problem" · hint "Sign in, backups, points, updates" |
| settings.help.feedback | "Send feedback" · hint "An idea, a problem or a question" |
| settings.app.title | "App" |
| settings.app.summary | "What's new · v{INSTALLED_APP_VERSION}" |
| settings.app.whatsNew | "What's new" · value "v{INSTALLED_APP_VERSION}" · screen reader: "What's new, version {INSTALLED_APP_VERSION}" |
| guide.footer | "Prefer to be shown? Settings → From Gradely → Take the tour." (The FINAL block keeps From Gradely, so this line does not change.) |
| dataSummary.eyebrow | "ON THIS PHONE · ~{size}" (for example "~120 KB") |
| dataSummary.title | "Data summary" |
| dataSummary.sections | "YOUR STUDY MATERIAL" · "EXAMS" |
| dataSummary.rows | "Topics" · "Questions" (subtitle "{n} in total", trailing text the biggest type, for example "12 multiple choice") · "Exams" · "Attempts finished" · "Attempts in progress" |
| dataSummary.note | "Your topics, questions and exams are saved on this phone only. Your account and points are on our server. Keep a backup in case you lose your phone." |
| dataSummary.error | title "Could not read your data" · body "Something went wrong reading this phone." · button "Try again" |
| whatsNew.eyebrow | "GRADELY REVIEWER · v{version}" |
| whatsNew.title | "What's new" |
| whatsNew.card | left "Version {x.y}" · right the date, for example "13 Dec 2026" |
| whatsNew.empty | "Updates to the Reviewer will be listed here." |
| help.eyebrow | "GRADELY REVIEWER · v{version}" |
| help.title | "Fix a problem" |
| help.intro | "Tap a problem to see what to try. These tips work without internet." |
| help.contact.title | "Still stuck? Write to us" |
| help.contact.body | "Tell us what you tapped and what you saw. We will write back to your email." |
| help.contact.button | "Email support" |
| help.contact.mailSubject | "Gradely Reviewer help (v{version})" |
| help.contact.noMail | "No email app on this phone. Write to support@gradely.ph from any email app." |
| faq.eyebrow | "GRADELY REVIEWER · v{version}" |
| faq.title | "FAQ, terms and privacy" |
| faq.count | "{n} QUESTIONS" |
| faq.sections | "HOW IT WORKS" · "POINTS" · "PRIVACY" · "TERMS IN SHORT" · "THE LEGAL BITS" |
| faq.legal | "Terms of service" · "Privacy policy" · "Contact support" |
| faq.webError | "Could not open the website. Check your internet and try again." |
| feedback.eyebrow | "HELP AND FEEDBACK" |
| feedback.title | "Send feedback" |
| feedback.intro | "Tell us what would make the Reviewer better, or what went wrong." |
| feedback.kindLabel | "WHAT IS IT ABOUT?" |
| feedback.kinds | "An idea" · "A problem" · "A question" |
| feedback.prompts | idea "WHAT WOULD HELP?" · problem "WHAT WENT WRONG?" · question "WHAT WOULD YOU LIKE TO KNOW?" |
| feedback.placeholder | "Write it the way you would say it." |
| feedback.hint | "Please leave out other people's names and personal details." |
| feedback.count | "{n} of 2000" |
| feedback.screenshot | "Add a screenshot (optional)" · "Screenshot added" · remove "Remove the screenshot" |
| feedback.replyLine | "We reply to {email}" |
| feedback.send | "Send to Reviewer" · while sending: spinner, screen reader "Sending" · disabled under 3 characters |
| feedback.offline | title "You are offline" · body "Sending needs internet. What you wrote is kept here. Tap Send when you are back online." · link "Or write from your email app instead" |
| feedback.mail | subject "Gradely Reviewer feedback: {an idea / a problem / a question}" · fallback if no mail app: "No email app on this phone. Write to support@gradely.ph from any email app." |
| feedback.throttled | title "Not sent yet" · body "You have sent several messages in the last hour. What you wrote is still here. Try again later." |
| feedback.busy | title "Not sent yet" · body "Our server is busy. What you wrote is still here. Try again in a moment." (for 503 and other server errors) |
| feedback.invalid | title "Not sent yet" · body "We could not accept that message. Check it and try again." (for 422 with no field message) |
| feedback.pictureTooLarge | title "That picture is too large" · body "Choose a screenshot, not a camera photo." |
| feedback.sent | title "Thank you" · body "Your message reached the Reviewer team. If it needs an answer, we will write to {email}." · "Reference {ref}" · button "Back to Settings" |
| topics.empty | "No topics yet" · "A topic is a set of your questions." / "It is free and stays on this phone." (two rows, 14 Dec) · button "New topic" |
| exams.empty | `EXAMS_EMPTY_TITLE` "No exams yet" · `EXAMS_EMPTY_BODY` "Make an exam from a topic." / "It shows up here." (two rows, 14 Dec) · button "New exam" |
| progress.empty | "No scores yet" · "Finish an exam first." / "Your weak spots show up here." (two rows, 14 Dec) · button "New exam" |

Removed from section 5 on purpose: the line "We read every one" (a promise the team cannot prove) and "Fix a problem" hint "Sign-in" (voice guide says "sign in").

### 5b.2 What's new (bundled in `src/features/whatsNew/releases.ts`)

Newest first. Dates are **TBD**: I have no shell in this session, so I could not run `git log -p app.json`. The commit log in `.git/logs/HEAD` has no version bumps, and `app.json` today says `1.1`. Ed or the coordinator fills the two dates (`YYYY-MM-DD`) before the build. Until then the builder uses the day of the store build for 1.1 and leaves 1.0 as TBD in the PR.

**Version 1.1** · date TBD (the release being made now)
- Take the tour and a step-by-step guide, to learn every part of the app. Find them in Settings.
- Pick your city when you set up. You can change it any time in Profile.
- Weak spots in Progress shows your weakest topic and the type of question you miss most.
- Points history shows refunds, and a balance below zero if a refund takes points back.
- New in Settings: Data summary, FAQ, Fix a problem and Send feedback.
- Sign-up asks you to confirm that you are 16 or older.
- Screens fit large text better, and Add question stays above your phone's buttons.
- Empty Topics and Exams tabs show one New button. Results no longer has a delete button: delete an exam from its ⋮ menu.

**Version 1.0** · date TBD
- Write your own topics and questions: multiple choice, true or false, identification and essay.
- Import questions from an Excel sheet, or export a topic to one.
- Study with flashcards. They work without internet.
- Make an exam from a topic. Each item costs 0.25 points.
- Take exams, see your score and retake the items you missed.
- Buy points in the app, and back up your topics to restore them on a new phone.

Held back on purpose (do not add until true at release): sending points by User ID (add "Send points you bought to a friend with their User ID." to 1.1 only if sending is on in production), anything about ads or Earn (off in production), and the Send feedback line if reviewer-api `POST /v1/feedback` is not deployed with this build.

### 5b.3 Fix a problem (`src/features/help/helpTopics.ts`)

Each topic: a title (the folded row) and a body. Each body line is one paragraph or one numbered step. Tap targets named here match the screens today.

1. **I can't sign in**
   - Use the way you signed up: email and password, Continue with Google or Continue with Apple.
   - Check your email for typing mistakes. A password has at least 8 characters.
   - Forgot it? On the sign in screen, tap Forgot your password?. We email you a 6-digit code. Type it with a new password, then sign in.
   - No email? Look in your spam folder, then ask for a new code.
   - "Too many tries"? Wait a minute and try again.
   - Signing in needs internet. After you have signed in, the app opens without it.

2. **My points did not show up**
   - If you paid, the points are on the way. The store and our server can take a minute. You will not be charged again.
   - 1. Open Points → Buy points. If you see "Payment received", tap Check again.
   - 2. Close the app and open it again with internet on. The app checks for new purchases every time it opens.
   - 3. Still nothing after a few minutes? Do not buy again. Email us the receipt from Google Play or the App Store.

3. **I was charged but the exam did not start**
   - Points come off when an exam is made. If the internet drops, the app saves your exam and makes it when you are back online. You will not be charged twice.
   - 1. Open Exams. If the exam is there, tap it.
   - 2. If a message asks for internet, connect and tap Try again.
   - 3. Open Points → History to see what was charged.
   - 4. Points gone and no exam? Email us the exam name and the time.

4. **Restore my topics on a new phone**
   - 1. Sign in with the same account that made the backup. A backup opens only in that account.
   - 2. Connect to the internet once, so the app can open the backup with your account.
   - 3. Go to Settings → Your data → Backup and restore.
   - 4. Tap Restore from Drive (Android) or Restore from iCloud (iPhone). Or tap Restore file and pick a backup file.
   - 5. Type RESTORE to confirm. Restoring replaces what is on the phone.
   - "Different account"? Sign in as the account that made it.
   - "Newer version"? Update the app, then restore again.
   - No backup anywhere? We have no copy of your topics, so they cannot be recovered.

5. **The app is slow or my phone is full**
   - 1. Close the app and open it again.
   - 2. Free space in your phone's storage settings. Photos, videos and apps you do not use take the most.
   - 3. Go to Settings → Your data → Backup and restore. Old backup files sit on the phone until you delete them. Delete the old ones once a backup is safe in Google Drive or iCloud Drive, or shared to another place. Deleting a backup file does not delete your topics.
   - 4. Update the app to the newest version.
   - Still slow? Email us your phone model.

6. **The app asks me to update**
   - Older versions stop working when something changes on our server. Your topics and exams stay on this phone.
   - 1. Tap Update Gradely Reviewer.
   - 2. Install the update from the store page.
   - 3. Open the app again.
   - No update shown? Open the store app and check its Updates list, then try again.

7. **Another person's topics are on this phone**
   - One phone holds one person's topics. When you sign in on a phone that holds another person's, the app asks first. Their topics are not erased without their code.
   - 1. Type CONFIRM, then tap Send code. We email a 6-digit code to the owner. It lasts 15 minutes and works once.
   - 2. Ask the owner for the code. Type it in.
   - 3. Tap Save to keep a backup for them, then tap Erase and continue.
   - Cannot reach the owner? Tap Sign out. Their topics stay on the phone. If the phone is yours now, clear the app's data in your phone's settings, or delete and install the app again. That erases it without a code.
   - Did we email you a code, and you do not know who asked? Do not share it. Your topics stay on the phone.

### 5b.4 FAQ answers (`src/features/faq/faqEntries.ts`)

All answers were checked against `gradely-landing/lib/reviewerLegalContent.ts` (privacy and terms, last updated 13/12/2026). If either page changes, change the answer in the same pass.

**HOW IT WORKS**

Q: How do exams work and what do they cost?
A: You make an exam from one of your topics. Each item costs 0.25 points, so a 20-item exam costs 5 points. The price shows before you make it. Points come off when the exam is made, so you need internet then. After that, you can take the exam without internet. A retake costs 0.25 points for each item you retake. Deleting an exam does not give its points back.

Q: Does the Reviewer work without internet?
A: Most of it does. Your topics, questions, flashcards and exams you already made work without internet. You need internet to sign in, to make or retake an exam, to buy or send points, and to restore a backup on a new phone. A backup made offline waits on your phone and goes to Google Drive or iCloud Drive when you are back online.
Extra line **(Earn on only)**: Watching an ad for points needs internet too.

Q: What happens if I lose my phone?
A: Your account and points are safe on our server. Sign in on a new phone to use them again. Your topics, questions and exams were only on the old phone, and we have no copy. If you had a backup in Google Drive or iCloud Drive, restore it on the new phone. If not, they are gone. Make a backup today in Settings → Your data → Backup and restore.

Q: How do I move my topics to a new phone?
A: On the old phone, go to Settings → Your data → Backup and restore and tap Back up now. Turn on Google Drive (Android) or iCloud Drive (iPhone) so the backup goes there. On the new phone, sign in with the same account, open Backup and restore and tap Restore from Drive or Restore from iCloud. You can also tap Restore file and pick a backup file. Restoring replaces what is on the phone, so you type RESTORE to confirm. A backup opens only in the account that made it.

**POINTS**

Q: Do points expire?
A: No. Points do not expire. They have no cash value: you cannot sell them or change them into money. There is no subscription. You pay for exams with points, and writing topics and questions and studying with flashcards cost nothing.
Extra line **(Earn on only)**: Points from ads do not expire either.

Q: Can I send points to a friend?
A: Yes, when sending is on in the app. You can send points you bought and have not used. Go to Points → Send points, type your friend's User ID and the number of points. Your friend finds their User ID in Settings → Profile. The app shows their first name and last initial before you confirm, so check it is the right person. A send cannot be undone, except by a store refund. You can check User IDs and send at most 60 times a day in total.

Q: Why can't I send points I earned? **(Earn on only)**
A: Points from ads stay with you. You can use them for exams, but you cannot send them, sell them or change them into money. Google's rules for these ads say rewards must stay with the person who earned them. Points we give you, for example to fix a problem, cannot be sent either. Only points you bought can be sent.

Q: What happens if a store refunds my points?
A: Google Play or the App Store decides refunds, not us. If a store refunds a pack, we take that pack's points back. If you sent some of them to a friend, we take those from your friend. Your balance can go below zero, and then you cannot make new exams or send points until it is above zero. The next points you get fill the gap first. A balance below zero is never money you owe.

**PRIVACY**

Q: Where is my data stored?
A: Your topics, questions, exams, answers, scores, profile photo and reminder settings are on your phone only. Your account is on our server: your email, name, User ID, city, sign in and points. Our server is in Singapore. We keep no copy of your topics, so keep a backup.

Q: What leaves my phone?
A: Only what you choose to send, plus the normal connections the app needs. Your topics leave the phone when you back them up to Google Drive or iCloud Drive (each backup is locked to your account) or when you export a topic to Excel and share it. When you make or retake an exam, only its name and number of items go to our server, for your points history. Your questions, answers and scores stay on the phone. The app has no analytics and does not track you across other apps or websites.
Extra line **(Earn on only)**: When you tap Watch an ad, Google receives your phone's IP address, a device ID used by its ad system, and which ad was shown. It never receives your topics, name, email or account. The ads are not based on your interests.

Q: Can I delete my account?
A: Yes. Go to Settings → Profile → Delete my account. It is permanent. It erases your name, email, User ID, city, points, points history and purchase records. Points you hold are lost and not refunded. Your backups can never be opened again. The app erases your topics and exams from that phone. Points you already sent stay with the people you sent them to.

**TERMS IN SHORT**

Q: Who is the Reviewer for?
A: Students and people reviewing for exams, aged 16 and up. When you make an account, you confirm that you are 16 or older. If you are 16 or 17, you are still a minor in the Philippines, so read the terms and privacy policy with a parent or guardian, and ask them before you buy points. The Reviewer is an independent app. It is not made or endorsed by any government agency, exam body or school. It has no question bank: you write or import your own. It cannot promise you a pass or any score.

Q: What am I responsible for?
A: Keep your password, or your Google account or Apple Account, to yourself. You are responsible for what happens under your account. Back up your topics, because we cannot see or recover them. Write, import and share only questions you have the right to use. Check your own answer keys, because scores come from the answers you wrote.

Q: What can I not do?
A: Do not use the Reviewer for anything unlawful. Do not get into another person's account or use someone's phone without their agreement. Do not guess or collect other people's User IDs. Do not use bots, scripts, emulators or several accounts to get, move or use points. Do not buy points, send them, then ask for a refund to get points for free. Do not copy, resell or take apart the app. Do not interfere with the service.

Read the full terms and privacy policy from the rows under THE LEGAL BITS.

### 5b.5 Notes for the coordinator (not for the app)

Could not confirm:
- **Release dates for 1.0 and 1.1.** No shell here, so no `git log -p app.json`. The reflog has no version bumps. The first commit is 24 Nov 2026 and the last commit before this spec is 13 Dec 2026 (15:xx, +08).
- **Which features shipped in 1.0 and which in 1.1.** The commit messages (13 commits, `.git/logs/HEAD`) show order but not the version. I put the foundation (topics, questions, import, flashcards, exams, points, backup) in 1.0, and the work after the 8 Dec commit (tour, guide, city, Weak spots v3, refunds, 16+) in 1.1. If 1.0 already had any 1.1 line, move it.
- **Sending points in production.** The guide and terms treat it as on "when turned on". If it is off at release, hide the FAQ entry "Can I send points to a friend?".
- **Reviewer iOS update link.** `RequiredUpdate.tsx` opens `gradely.ph/reviewer` on iPhone until the listing exists. The "update" topic says "the store page"; change it if the iPhone link is still the website.
- **Reset code lifetime and offline sign-in limit.** The code does not say how long a password reset code lasts or whether a signed-in session ever expires offline, so neither is promised in the copy.
- **Existing mismatch:** the app still says "Log in" (`AuthModeTabs.tsx`) and "Log out" (`profile.tsx:110`), while the voice guide says "sign in". The copy above says "sign in" and never "log in". Decide before the next copy sweep.

Legal-compliance should read the FAQ before it ships. It restates the privacy and terms pages (ages, refunds, below-zero balance, deleting an account, ad data) in shorter words.

Added two FAQ entries beyond the section 5 list ("Can I send points to a friend?" and "What happens if a store refunds my points?") because the terms give them weight. Drop them if the builder wants only the original twelve.
