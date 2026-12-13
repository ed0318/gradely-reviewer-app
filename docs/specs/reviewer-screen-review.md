# Reviewer: screen review (organisation and ease of use)

Status: **REVIEW for Ed (13 Dec 2026).** Owner: ui-ux-designer. Product code untouched (read-only).
Ask (Ed, 13 Dec): "review all the screens, make them organized and easy to use". Audience: students and board-exam reviewees, 16+, Philippines, phones including large text and small Android.

Constraints kept: Reviewer UI = gradely-app UI (shared components are copies; no new component is proposed except where marked NEW); user controls every study setting; tour only points; per-screen SQLite reads; no backend or schema change; Earn is behind `EXPO_PUBLIC_EARN_POINTS` and the ad flow is not redesigned.

Earn numbers Ed approved (13 Dec, from the coordinator): **0.5 point per ad** (2 units), **10 ads per rolling 12 h**, **bonus 5 points (20 units) per 100 ads in a rolling 5 days**. So one full window = 5 points = 20 exam items; 100 ads = 50 points + 5 bonus.

Method: read every route in `app/` and the components each one draws. Not run on a device, so nothing below is measured. Contrast numbers were not recomputed (CLAUDE.md says the palette passes); small muted text (11.5 to 13 px, `inkMuted`) is the first place to check on a sun-lit phone.

**Not reviewed (read only the route, not the internals):** `forgot-password`, `reset-password`, `+native-intent`, handover steps (`HandoverCodeStep`, `HandoverEraseStep`, `HandoverConfirmStep`), question editor sub-components (`AnswerSection`, `ChoiceEditor`, `QuestionTypePicker`), flashcard deck faces, import preview and issue list, backup screen internals, the tour overlay, seasonal theme art, `RequiredUpdate`, large-text (200%) behaviour of footers with a price pill.

---

## 1. Screen inventory

```text
Signed out   (auth)/sign-in (Log in | Create account, Apple, Google, LegalNote)
             (auth)/forgot-password -> (auth)/reset-password
Hand-over    handover (3 steps: confirm -> code -> erase)
Setup        onboarding (1 Who -> 2 Points alert -> 3 First topic, optional)
Signed in    TOUR host over everything (Show me spotlight)
 Tabs (5)    index = Home
               Up next card -> exam/[id]/take
               New exam card -> exam/new ; New topic card -> NewTopicDialog (sheet/dialog) -> topic/[id]
               Study goals card (+ ExamDateDialog)
               Continue reviewing (3) -> exams/[id] ; Show all -> Exams tab
               Your topics (3) -> topic/[id] ; Show all -> Topics tab
             topics = Topics (search/sort, New topic) -> topic/[id]
             exams  = Exams (search/sort/status, New exam) -> exams/[id]
             progress = Weak spots (scope TOPIC field; Summary; folds Topics / Question types / Most missed)
                          topic row -> topic/[id] ; missed exam -> exam/[id]/results ; link -> settings
             points = Points hub (balance card -> History row; Earn*, Buy, Send rows)
 Header      on every tab: eyebrow, Points pill -> /points, picture -> settings
 Pushed      settings/index -> settings/profile (photo, name, city, email, USER ID, Delete account)
                            -> settings/guide (6 parts + Keep it safe)
                            -> settings/backup (back up, restore, auto, cloud, files)
                            -> points/history
                            groups (folded): From Gradely (tour, guide) | Notifications (low points)
                                           | Study goals (+ dialogs) | Your data (backup)
             topic/[id] -> question/[id] ; topic/[id]/import ; topic/[id]/flashcards
                           TopicMenu (Rename, Import, Export, Delete) ; TopicDetailsDialog
             exam/new (TopicPickerModal, SchedulePanel, ChargeSheets: NotEnoughPoints | OfflineCharge)
             exams/[id] (status card, SCORES, ATTEMPTS, ExamMenu: Delete only) -> exam/[id]/take
             exam/[id]/take (Quit and Submit confirm modals) -> exam/[id]/results (retake x3, delete)
             points/earn* (AdExplainerSheet, WhyAdPointsSheet, DummyAdScreen in dev)
             points/buy   points/send (form -> confirm -> done, one route)   points/history
* Earn is hidden while EXPO_PUBLIC_EARN_POINTS is off, or when the server says ads are off.
```

Taps for the main paths (from a signed-in Home): new topic and first question 4; make exam from a topic 3; take an exam 2; retake what I missed 3 (exam, Start... Results, Retake missed); buy points from "not enough points" **4** (target 2, see B-2); receive points (find my User ID) **4 plus a scroll** (target 2, see B-3).

---

## 2. Findings by screen, grouped into build batches

P0 = wrong or harmful, fix before it ships. P1 = slows or loses the user on a main path. P2 = polish.
Every fix names the component. "Reuse" means an existing shared component; NEW is marked.

### Batch A: Earn and Points hub (do with the AdMob spec T4/T5, no extra work item)

| # | Pri | Where | Finding | Fix |
| :- | :- | :- | :- | :- |
| A-1 | **P0** | `hubView.ts` `describeEarnRow` (status null) | With no status yet (first load, offline) the row says "+1 point" because it uses `UNITS_PER_POINT`. Ed approved 0.5 point. A wrong reward shown to a student is a money claim. | When `status` is null show "Watch an ad" with no amount, or the last cached `unitsPerAd`. Never a constant. Add a test with 2 units. |
| A-2 | P1 | `earnView.ts`, `EarnStatusCard`, `AdExplainerBody` | Copy is the Phase 1 "round" model: "7 of 10 ads left this round", "Next round at 12:00 PM", "A new round starts every 12 hours". The approved model is a rolling 12 h, so "round" is false and "every 12 hours" misleads (an ad frees 12 h after it was watched). | Use "N of 10 ads left" and "Next ad at 8:00 PM" (`next_slot_at`, Asia/Manila). Hide the next-slot line at 10 of 10. Explainer step 3: "You can watch 10 ads in any 12 hours. Each one frees up 12 hours after you watched it." Capped line: "You have watched 10 ads. Your next ad is at 8:00 PM." |
| A-3 | P1 | `EarnStatusCard` | Needs the bonus block (spec AC18) and none exists. | NEW `EarnBonusProgress` inside the same Card, under the ads-left bar, separated by `Divider`: "BONUS" eyebrow, "37 of 100 ads", a second `ProgressBar`, "+5 points when you reach 100 · ends Thu, 18 Dec, 3:15 PM". Before a run starts: "Watch 100 ads in 5 days for +5 points." Hidden when `bonus` is null. One accessible label for the whole block. |
| A-4 | P1 | `app/points/earn.tsx` | The same fact "ad points can't be sent" appears four times: footer rule, explainer step, "Why ad points stay with you" link, and the caption line. Screen is a scroll plus a pinned button, so each repeat pushes the status card's neighbours down on a small phone. | Keep the footer rule (always visible) and make its tail a link: "Points from ads stay with you. Why?" opening `WhyAdPointsSheet`. Delete the separate link row. Keep the caption (30 seconds, sound, data) but one line shorter. |
| A-5 | P1 | `EarnNoteView`, new `ReportAdLink` | "Report this ad" (D12) has no home. | Under the closed/granted note, left-aligned text link, 44 pt target, `accessibilityRole="link"`, label "Report this ad". Not in the footer, so it never competes with Watch. |
| A-6 | P1 | `rewardedAdFlow` new phase `consentNeeded` | After a declined EEA form the user needs a way forward. | Neutral note (icon `info`) from `describeNote`; footer stays the normal Watch button (a new tap re-runs `gatherConsent`). Do not use the danger tone: declining is the user's choice. |
| A-7 | P1 | `PointsActionList` Earn row | Row text must follow the spec: ads left, or the next-slot time when capped. | "Watch an ad · +0.5 point" / "7 of 10 ads left"; capped: "Next ad at 8:00 PM"; offline "Needs the internet" (already there). Do not show the bonus on the hub row; one number per row. |
| A-8 | P2 | `earnView.ts` | Singular "point" hard-coded in "Adding your point…", "no point this time", "Your point is on its way". True at 0.5, but "+0.5 point" must read right to a screen reader. | Keep the singular strings; check `pointWord(0.5)` and `describePoints(2)` read "0.5 point" and that VoiceOver says "zero point five points". Add the case to `pointWords` tests. |
| A-9 | P2 | `EarnStatusCard` | Bar shows ads *left* (full = fresh). A student reads a filling bar as progress. | Keep as is (matches the words "7 of 10 left"); only say "left" next to it. No change unless user testing shows confusion. |
| A-10 | P1 | Settings "Your data" group (`BackupSettingsSection`) | "Ad privacy choices" row (D10) needs a place. | Add it as a second row of "Your data" (rename the group summary to "Backup and privacy"). Shown only when `privacyOptionsRequirementStatus === REQUIRED` and Earn is on. Value text none, chevron yes. |

Earn against the 10 per rolling 12 h cap: the screen states match (loading skeleton, offline, error with Try again, ads off with Buy points, capped replaces the button). Missing only what A-2, A-3 and the slot timer (AC19, in `useAdStatus`) add. **Bonus caution:** 100 ads in 5 days needs 10 ads in each of ten 12-hour slots with no miss; the card must not read like a promise. See decision D-2.

### Batch B: Points flows (buy, send, receive, not-enough)

| # | Pri | Where | Finding | Fix |
| :- | :- | :- | :- | :- |
| B-1 | P1 | `app/points/buy.tsx`, `history.tsx` | Loading is a lone `ActivityIndicator` (also on exam/new, take, results, topic, question, import). Spec rule: skeleton, not a lone spinner. | Reuse `Bone`. Buy: three bone rows the height of `PackOption` (58) plus the balance row. History: five bone rows (52). Detail screens (topic, question, results): keep the spinner only if the read is under 300 ms; otherwise a header-shaped bone. P2 for the detail screens. |
| B-2 | **P1** | `ChargeSheets` -> `NotEnoughPointsSheet` | "Get points" runs `router.push('/points')`: the Points tab, then a second tap on Buy. The student stopped mid-task (making an exam) and needs the shortest way to points. | Primary "Buy points · from ₱X" -> `/points/buy`. When Earn is on, a quiet second button "Earn points" -> `/points/earn`. Dismiss the sheet first (already done). Verify the back stack returns to `exam/new` with the form kept. |
| B-3 | **P1** | In-flight User ID. `PublicIdRow` lives only at the bottom of `settings/profile` | The send flow is built; the **receive** half is 4 taps and a scroll (picture, Your profile, scroll, Copy). A friend can only send what they can ask for. | On the Points hub add a small row under the action Card: "Your User ID" with the mono value and a Copy button (Reuse `Row` + `InlineActionButton`). Tapping Copy shows the existing "copied" note. Keep Profile as the place that explains it. Offline and no ID yet: "Connect to see your User ID." |
| B-4 | P1 | `SendFormStep` | Intro, sendable line, a note, the ID field, the points field and "How it works" all sit above the fold on a 360 dp phone, and the only primary button is pinned below. Keyboard covers it on small Android (`behavior` undefined on Android; relies on window resize). | Move `SendHowItWorks` below the fields (it is). Make the sendable line the field's help text only (already in `SendField` help) and drop the separate `sendable` line when the help is shown. Test on a 5-inch Android with the keyboard open. |
| B-5 | P2 | `app/points/send.tsx` | Send uses `BackBar` plus a 30 pt body title, every other pushed screen uses `PushedScreenHeader` (eyebrow plus title). Visible jump when moving between Buy and Send. | Step 1 uses `PushedScreenHeader backLabel="Back" eyebrow="POINTS" title="Send points"` and drops the body title. Steps 2 and 3 keep their own headings (they are questions/results, not page names). Keep `isDisabled` back while sending. |
| B-6 | P2 | `buy.tsx` intro | Two intro lines plus the calculator heading say what points are. "Points you buy can be sent to someone." sits alone as a line. | One intro: "One-time purchase. No monthly subscription. Points pay for each exam and retake. Points you buy can be sent." Keep the calculator. |
| B-7 | P2 | `PointsButton` on the Points tab | The header pill opens `/points` while you are already on it. | On the Points tab render it as non-pressable (or `router.navigate`), same look. |
| B-8 | P2 | Settings "Points & history" row | Duplicates Points -> History. | **Keep.** It mirrors gradely-app's Settings and the guide names it. Listed so nobody removes it by mistake. |
| B-9 | P2 | `SendDoneStep`, `SendConfirmStep` | Good: name plus ID line, warning, "Try again" reuses the idempotency key, Back blocked while sending. No change. | none |

Notices (in-flight): `NoticesHost` draws nothing, counts arrivals and opens the tapped screen; there is no visible list yet. Check on device: a received-points notification should open **History** (not the Points hub) with the new row visible and the balance refreshed. If the pill/bell count is meant to show, it has no screen in this build ("not reviewed": no bell component found in the headers I read).

### Batch C: Exam flow

| # | Pri | Where | Finding | Fix |
| :- | :- | :- | :- | :- |
| C-1 | **P1** | `TakeHeader`, `TakeFooter`, `TakeExamSession` | A student can flag questions, and Submit says "Flagged 3 questions", but the only way back to them is Previous, one at a time. On a 50-item exam that is the main reason to abandon a mock exam. | NEW `QuestionMapSheet` (Reuse `Sheet`): tapping the "7 / 30" count opens a grid of numbered cells (44 pt, 5 per row), each shows answered / blank / flagged by shape plus a letter-free icon (flag glyph, filled dot, empty ring), not colour alone. Tap jumps. The Submit confirm gets a quiet "Review flagged" action that opens the sheet filtered. No new data: answers are already in state. |
| C-2 | P1 | `app/question/[id].tsx` | "Done" and a red full-width "Delete question" are adjacent at the end of a long form; the screen already autosaves, so Done only goes back. A thumb that scrolled to the end lands on Delete. | Move Delete to a `BarAction` (`moreVertical`) menu in the header's `trailing` slot beside `SaveIndicator` (as `ExamDetailHeader` does), keeping the existing confirm. Keep Done as the single primary, pinned in a footer so it needs no scroll. |
| C-3 | P1 | Home first run (`app/(tabs)/index.tsx`, `NewExamCard`, `NewTopicCard`) | A fresh phone shows New exam (navy) beside New topic. New exam leads to "Make a topic first". Home should say what to do first. | With zero topics: New topic takes the navy style and New exam shows "Needs a topic" as its subtitle in the muted style (still tappable; it explains). With 1+ topics both as today. No new component; two style variants in the existing cards. |
| C-4 | P1 | `app/(tabs)/progress.tsx` (Weak spots) | A dead end: it lists the weakest topic and most-missed items, but the next study step is two screens away (open topic, then flashcards or exam). | On `TopicTrendRow` and the weakest-topic summary add a quiet "Study this topic" link to `/topic/[id]/flashcards` and keep the row tap to the topic. At Most missed the exam group already goes to Results where "Retake the N I missed" lives (good). |
| C-5 | P2 | `ExamMenu` | A ⋮ menu with one item (Delete exam). Results has its own trash icon. | Keep the menu (gradely-app pattern, room for Rename later). Add "Rename exam" only if Ed wants it; otherwise leave. |
| C-6 | P2 | `ResultsHeader` remark | "galing! best score so far" is the only Tagalog on screen; everything else is English. | Decision D-4 (copywriter). Default: keep, it is the handwriting touch Ed chose; add it to the copy deck so it is deliberate. |
| C-7 | P2 | Footers (`CreateExamFooter`, `ResultsFooter`, `TakeFooter`, `EarnFooter`, send steps) | `paddingBottom: 30` is hard-coded, and `Screen` already adds the system bottom inset on pushed screens. On gesture-nav phones the gap under the button is about 30 + inset; on a small Android that is a visible strip of lost height. | One shared `space.footerBottom` token = 12, and let `Screen`'s inset do the rest. Check the three-button `ResultsFooter` at 200% text still fits above the fold. |
| C-8 | P2 | `exam/new` | Loading is a spinner (see B-1). The "Make a topic first" empty state uses `router.navigate('/topics')`, leaving `exam/new` on the stack. | Use `router.replace('/(tabs)/topics')`. |
| C-9 | P2 | Route names | `exam/[id]/...` (attempt id) and `exams/[id]` (exam id) differ by one letter. Not user-visible, but a trap for the next developer and for deep links. | Rename in a later code pass (`attempt/[id]/take|results`). Do not do it during the UI batch. |

### Batch D: Home, Topics, Settings, onboarding, auth

| # | Pri | Where | Finding | Fix |
| :- | :- | :- | :- | :- |
| D-1 | P1 | `OnboardingAlertStep` (step 2) | A new student is asked to set a "low points alert" before they have seen their balance or what a point buys. The welcome points exist (`welcome_bonus` in History) but no screen says "you start with N points". | Step 2 first line: "You start with N points (X items)." from the account balance if known, else omit. Keep the switch below it. One line, no new screen. Needs the balance on the phone; if not yet read, skip the line. |
| D-2 | P2 | Back labels | "Back" (Settings, Points pages), "Topics", "Topic", "Exam", "Settings". Same type of screen, three styles. | One rule: name the screen you return to when it is one level up in a stack (Topic, Settings, Exam), "Back" when you can arrive from several places (Settings, Buy, Earn, History, which open from tabs and from sheets). Apply in `PushedScreenHeader` call sites. |
| D-3 | P2 | `settings/profile` footer | Two stacked buttons (Save, "Discard and go back"/"Back to Settings"). Fine on a tall phone; at 200% text the footer eats the form. | Make the footer single-row at large text: Save only, Back is already in the header. Keep as is at normal size. |
| D-4 | P2 | `settings/index` | Order today: profile card, Points & history, SETTINGS: From Gradely, Notifications, Study goals, Your data, Logout. Matches gradely-app. | **Keep.** Only A-10 adds a row. |
| D-5 | P2 | `YourTopicsStrip` | Horizontal strip scrolls sideways (gradely-app's pattern). On a 320 dp phone the third card is invisible with no hint. | Keep (parity). Make the card width ~85% so a sliver of the next one shows. |
| D-6 | P2 | `TopicsScreen`, `ExamsScreen` | Good. Search, sort, status segments, empty and error states are all present. No change. | none |
| D-7 | P2 | Auth (`sign-in`) | Complete: Log in / Create account tabs, rules list, Apple/Google, forgot password, legal note. One note: the submit button sits above the Apple/Google buttons, which is gradely-app's order. | none |

---

## 3. Navigation and IA

Before and after are almost the same; the change is **shortcuts**, not new tabs. Five tabs stay (Home, Topics, Exams, Progress, Points), matching gradely-app.

```text
BEFORE                                          AFTER
Points tab                                      Points tab
  balance card -> History                         balance card -> History
  Earn* / Buy / Send                              Earn* / Buy / Send
  (User ID only in Settings > Profile)            "Your User ID  K7M2Q9X  [Copy]"        (B-3)
Not-enough-points sheet -> Points tab           Not-enough-points sheet -> Buy points    (B-2)
                                                  (+ Earn points when on)
Take exam: Previous / Next only                 Take exam: tap "7 / 30" -> question map   (C-1)
Progress: read-only lists                       Progress: topic row has "Study this topic" (C-4)
Settings > Your data: Backup                    Settings > Your data: Backup + Ad privacy choices*  (A-10)
Home (new phone): New exam / New topic equal    Home (new phone): New topic first           (C-3)
Question editor: Done + Delete in the body      Question editor: Delete in header menu       (C-2)
* only when Earn is on / consent form is required
```

Tab naming: the Progress tab opens a screen titled "Weak spots" (eyebrow PROGRESS). Left as is (tour and guide text name both). See D-3 below.

---

## 4. Decisions for Ed

| # | Question | Default taken |
| :- | :- | :- |
| D-1 | **Bonus window wording.** Ed's message says "100 ads in a rolling 5 days"; the AdMob spec (D3) is a **run** that starts at the first ad and lasts 120 h. They differ when a student pauses. Which should the Earn card describe? | The run (as written in the spec): "37 of 100 · ends Thu 3:15 PM" is the only version that can show an end time. |
| D-2 | **Bonus reachability.** 100 ads in 5 days needs every one of the ten slots used with no miss. Keep 100/5 days and show it honestly, or change the target (for example 80, or 7 days)? | Keep as approved; the card says "ends ..." and never "you will get". Ed or finance can change config later. |
| D-3 | **Progress tab title.** Tab says Progress, page says Weak spots. | Leave. A rename touches the guide and tour copy; worth it only if testers get lost. |
| D-4 | **"galing!" on Results.** Keep one Tagalog word in an English app? | Keep. |
| D-5 | **Exams from more than one topic.** Board reviewees often study several subjects; an exam takes one topic today (`exam/new` has a single topic picker). That needs a data-shape change, so it is out of this review. Do you want it scoped? | Not now; ask users first. |
| D-6 | **Receive row on Points hub (B-3).** Copy button on the hub, or leave the User ID in Profile only? | Add the row; it is the cheapest fix for a feature (Send) that otherwise works only for people who found their ID. |
| D-7 | **Welcome points line in onboarding (D-1 above).** OK to state the starting balance on step 2? | Yes, if the balance is on the phone; otherwise skip the line. |

---

## 5. Build order

1. **A (Earn)**: A-1 is a P0 and must land before Earn is switched on; A-2 and A-3 are the AdMob T4/T5 work. Wording through the copywriter (T4).
2. **B-2, B-3, B-1**: shortest path to points; skeletons.
3. **C-1, C-2**: the two exam-flow gaps. C-1 adds one new component (`QuestionMapSheet`).
4. **C-3, C-4, D-1**: first-run and Progress shortcuts.
5. **P2 sweep** (back labels, footer inset, header on Send, paddings) as one pass, after a device check at 200% text on a small Android.

New components: `EarnBonusProgress` (spec'd above, A-3), `ReportAdLink` (A-5), `QuestionMapSheet` (C-1). One token: `space.footerBottom` (C-7). Nothing else is new; everything else reuses `Card`, `Sheet`, `Row`, `Bone`, `InfoNote`, `PushedScreenHeader`, `BarAction`, `InlineActionButton`.

## Progress log
- [ui-ux-designer] screen review (inventory, findings by batch, IA, decisions) written; product code untouched; some screens marked not reviewed above
- [copywriter] Copy (final) for batches A-D written 13 Dec; batch A Earn strings are in reviewer-admob-earn.md

## Decisions (Ed, 13 Dec 2026) — FINAL
- Build **all batches A–D** (A ships with the AdMob work).
- D-1: bonus is a **true rolling 5 days (120 h)**, not a run: show "X of 100 in the last 5 days" (no end time); 5 points.
- D-2: keep 100 ads / 5 days.
- D-3: leave the Progress tab name as is.
- D-4: keep "galing!". D-6: add the "Your User ID [Copy]" row. D-7: starting-balance line OK if the balance is on the phone.
- D-5: multi-topic exams — not now.
- Ads: 0.5 point per ad; Android ads rated G, iOS T; "I'm 16 or older" checkbox at sign-up (see reviewer-admob-earn.md decisions).

---

## Copy (final)

Owner: copywriter, 13 Dec 2026. Strings live in code (no translation files). This section **supersedes** the wording in the findings above: "+0.5 point" (A-7, A-8) becomes "+0.5 points" (the app says "point" only for exactly 1, so "0.5 points"), and the bonus end time in A-3 is dropped (decision D-1: "X of 100 in the last 5 days", no end time). Style: no contractions, verb buttons, no "round" anywhere.

### Batch A: Earn and Points hub

All Earn, hub row, bonus, Report this ad, consent and sign-up strings are final in `reviewer-admob-earn.md`, section "Copy (final)". Items here only point to them or add what that file does not hold.

| # | key | text |
| :- | :- | :- |
| A-1 | `hub.earn.noStatus` | Watch an ad (no amount) |
| A-2 | `earn.adsLeft`, `earn.nextAd.*`, `earn.footer.capped` | "7 of 10 ads left", "Next ad at 8:00 PM.", "You have watched 10 ads. Your next ad is at 8:00 PM." |
| A-3 | `earn.bonus.*` | "BONUS", "37 of 100 in the last 5 days", "Watch 100 ads in any 5 days for +5 points." |
| A-4 | `earn.footer.rule` | Points from ads stay with you and never expire. Why? |
| A-5 | `earn.report.label` | Report this ad |
| A-6 | `earn.note.consentNeeded` | Ads need your OK first. Tap Watch an ad to see your choices again. |
| A-7 | `hub.earn.*` | "Watch an ad · +0.5 points" / "7 of 10 ads left" / "Next ad at 8:00 PM" / "Needs the internet" |
| A-8 | check | `describePoints(2)` must read "0.5 points". VoiceOver says "zero point five points". Add the case to the `pointWords` tests |
| A-10 | `settings.adPrivacy.row` | Ad privacy choices |
| A-10 | `settings.adPrivacy.a11y` | Ad privacy choices. Opens Google's privacy form. |
| A-10 | `settings.yourData.summary` | "Backup and restore" while the ad row is hidden; "Backup and privacy" only while the ad row shows |

### Batch B: Points flows

| # | key | text | notes |
| :- | :- | :- | :- |
| B-1 | `buy.skeleton.a11y` | Loading points packs | bone rows replace the spinner |
| B-1 | `history.skeleton.a11y` | Loading your history | |
| B-2 | `notEnough.buy` | Buy points · from ₱X | price from the server's cheapest pack; with no price: "Buy points". Replaces "Get points" |
| B-2 | `notEnough.earn` | Earn points | quiet second button, only when Earn is on |
| B-2 | `notEnough.note` | Your topics, questions and past scores stay on this phone. | unchanged |
| B-3 | `hub.userId.label` | Your User ID | eyebrow style, small row under the actions Card |
| B-3 | `hub.userId.copy` | Copy | a11y "Copy your User ID". After tapping, the existing "copied" note (`USER_ID_COPIED_NOTE`) |
| B-3 | `hub.userId.offline` | Connect to see your User ID. | existing Profile line, reused |
| B-3 | `hub.userId.hint` | Share it so a friend can send you points. | one line; Profile keeps its longer hint |
| B-4 | none | | drop the second sendable line only; no new text |
| B-5 | `send.header` | eyebrow POINTS, title "Send points", back label "Back" | steps 2 and 3 keep their own headings |
| B-6 | `buy.intro` | One-time purchase. No monthly subscription. Points pay for each exam and retake. Points you buy can be sent. | one paragraph. Replaces two intro lines |
| B-7 to B-9 | none | | |

### Batch C: Exam flow

| # | key | text | notes |
| :- | :- | :- | :- |
| C-1 | `take.map.open.a11y` | Question 7 of 30. Open the question list. | the "7 / 30" count becomes a button |
| C-1 | `take.map.title` | Questions | sheet title |
| C-1 | `take.map.hint` | Tap a number to go to that question. | |
| C-1 | `take.map.legend` | Answered · Not answered · Flagged | shape plus icon, not colour alone |
| C-1 | `take.map.cell.a11y` | Question 7, answered / Question 7, not answered / Question 7, flagged / Question 7, answered and flagged | |
| C-1 | `take.map.flaggedTitle` | Flagged questions | title of the filtered view |
| C-1 | `take.submit.reviewFlagged` | Review flagged | quiet action in the Submit confirm, shown only with 1 or more flagged. The existing "Flagged / 3 questions" line stays |
| C-1 | `take.map.close.a11y` | Close the question list | |
| C-2 | `question.menu.a11y` | More options | the header menu icon |
| C-2 | `question.menu.delete` | Delete question | the existing confirm text is unchanged |
| C-2 | `question.done` | Done | unchanged, now pinned |
| C-3 | `home.newExam.sub.noTopic` | Needs a topic | replaces "0.25 points per item" only when there are 0 topics |
| C-3 | `home.newExam.a11y.noTopic` | New exam. Needs a topic first. | |
| C-3 | `home.newExam.a11y` | New exam, 0.25 points per item | unchanged with 1 or more topics |
| C-4 | `weak.study` | Study this topic | link on each topic row and the weakest-topic summary |
| C-4 | `weak.study.a11y` | Study {topic name} with flashcards | |
| C-6 | `results.best` | galing! best score so far | kept (D-4). Lower case, as the handwritten note |
| C-8 | `exam.new.empty` | Make a topic first / An exam is made from the questions in a topic. Topics are free. | unchanged |
| C-5, C-7, C-9 | none | | |

### Batch D: Home, onboarding, auth

| # | key | text | notes |
| :- | :- | :- | :- |
| D-1 | `onboarding.alert.balance` | You have 8 points, enough for 32 exam items. | first line of step 2, from the balance on the phone (1 unit = 1 item). Skip the line if the balance is not read. 1 point: "You have 1 point, enough for 4 exam items." Why "You have", not "You start with": it stays true if the balance is not the welcome gift |
| D-1 | `onboarding.alert.subtitle` | Writing topics and questions is free. Each exam costs 0.25 points per item, so the app can tell you before you run low. | unchanged |
| D-2 | back labels | "Back" when the screen opens from several places (Settings, Buy, Earn, History, Send); the screen's own name one level up in a stack ("Topic", "Topics", "Exam", "Settings") | no new words |
| D-3 | `profile.footer` | Save | at large text only; Back stays in the header |
| D-5 | none | | |
| auth | `signup.age.*` | I'm 16 or older / Tap the box to confirm you are 16 or older. / We could not confirm your age. Tap the box and try again. | final in `reviewer-admob-earn.md` section 8 (with the Apple and Google gap) |

### Notes for the team
- "Log in" is the Reviewer sign-in word (tab and screens already use it); the Gradely voice guide's "sign in" is gradely-app only. Not changed here.
- Word list additions for Reviewer ads and sign-up are in `docs/brand/voice.md` ("Reviewer ads words").
- Wording to check with legal-compliance: "never expire" (explainer, footer, why-sheet) and the bonus lines `earn.bonus.*`, `earn.footer.bonus`.
- [mobile-react-native] batches B-D screen review finished (D-1, D-3, D-5, C-8, tests); Earn/auth files left to the other agent
