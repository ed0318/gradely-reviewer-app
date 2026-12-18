# Reviewer: daily inspiration, exam extras, music, and topic templates

Status: **DRAFT for Ed's approval (17 Dec 2026). PLAN ONLY, no product code until Ed approves.** Owner: tech-lead.
Repos: `gradely-reviewer-app` (Expo SDK 57). `gradely-reviewer-api` needs no change for Phases A and B. Exception (Ed 18 Dec): Phase C adds `users.education_level` to reviewer-api. Templates themselves never go to the server.
Clients: mobile only (iOS and Android). Everything here works offline except music from a link.

Read for this spec:
- app: `app/_layout.tsx` (RootNavigator, TourHost, OtaUpdateModal), `app/settings/index.tsx`, `app/exam/new.tsx`, `app/exam/[id]/take.tsx`, `app/exam/[id]/results.tsx`;
- `src/features/study/{studyFiles,studyFileParsing,studySettingsActions,queries}.ts` (the settings-in-a-JSON-file pattern), `components/StudyGoalsSection.tsx`;
- `src/features/account/components/settings/{SettingsSection,SettingsRows,SettingsSwitchRow}.tsx`, `src/features/account/session.ts` (the hand-over erase calls `deleteAllStudyFiles`);
- `src/features/exams/{examDraft,pickExamQuestions,actions}.ts`, `hooks/{useExamForm,useCreateExam,useTakeSession,useResults}.ts`, `components/{TakeExamSession,TakeFooter,TakeHeader,ExamCostStrip,CreateExamFooter,ResultsHeader,ResultsFooter}.tsx`;
- `src/features/examDetail/hooks/useExamRetake.ts`, `src/components/ConfirmDeleteModal.tsx` (already used with `tone="primary"` for Submit), `src/features/points/components/StepperField.tsx`;
- `src/lib/pointUnits.ts` (`MAX_EXAM_ITEMS = 100`, `findMaxExamItems`), `src/lib/manilaDay.ts`, `src/lib/serverClock.ts`;
- `src/db/migrations/001_initialSchema.ts` (`topic_questions`, `exams`, `settings`), `src/db/repositories/backupRestore.ts`;
- api: `app/Http/Requests/ChargeExamRequest.php` (`item_count` integer 1–100), `tests/Feature/ExamChargeTest.php::test_item_count_must_be_1_to_100_and_the_key_a_uuid`.

---

## Goal

**Who and why.** Students (11+) and board reviewees get a calmer, friendlier review session:
- a short encouraging line when they open the app;
- feedback as they move through an exam;
- no surprise point spending;
- a small celebration when they pass;
- their own music while they answer;
- in Phase C, ready-made topics for their level, imported from Add topic, with exams of 15–50 random questions.

**Observable outcome.**
- With Daily inspiration on, the first screen on the first open of a Manila day is a centred card with a verse or quote and a "Let's go" button.
- Every point-spending tap (create, schedule, each retake) asks first, showing the price and the balance after.
- Submitting shows "Checking your answers…" for about 3 s. A passing score then shows confetti; a failing score shows nothing extra.
- An exam the user makes from their own topic stays at most 100 questions (already true). A template exam is 15–50 questions picked at random (Phase C).
- Phase B: music plays only on the exam screen, from the user's files, direct links or built-in piano tracks, with play/pause, previous/next, shuffle and repeat.
- Every new behaviour has its own switch in Settings.

**How a failure is noticed.**
- `logAction` lines (dev log) for `Inspiration › Shown`, `Exam › Confirm charge`, `Results › Confetti`, `Music › Track failed`.
- A music track that fails to load shows a toast and is skipped. It never blocks the exam.
- Reading a broken preferences file falls back to the defaults and logs `[reviewer] preferences file not read`, as the study file does.

## Ed's standing rules applied

1. UI identical to gradely-app: only existing components (`SettingsSection`, `SettingsSwitchRow`, `ConfirmDeleteModal` tone `primary`, `Sheet`, `Button`, `PrimaryPill`, `Card`, `Note`, `StepperField`, `EmptyState`, `Icon`). New icon names go into `Icon.tsx`'s map, which is already on the `check:ui` allow-list.
2. **No SQLite change in Phases A and B.** Settings go in a JSON file in the document folder, copying `study/settings.json`. Phase C needs one migration (D-C1), which waits for Ed's OK.
3. The user controls everything: every behaviour below has an on/off switch and an editable value.
4. Dates use the server clock and the Asia/Manila day (`toManilaDay(serverNow())`), never the phone's date.
5. iOS 1.0 (9) is in App Review. **No iOS OTA until it is approved.** Phase A goes out by Android OTA now and by iOS OTA after approval. Phase B needs a new store build on both platforms.

---

## Phase split

| Phase | What | Ships by | Why it is OTA-safe or not |
| :- | :- | :- | :- |
| **A** | Daily inspiration (bundled verses and quotes); confirm before create, schedule and retake; checking moment plus confetti; passing mark; vibrate on Next (**Android only**, React Native's built-in `Vibration`). The 100-question limit needs no work (D-A9). | **OTA**: Android now, iOS after 1.0 is approved | JS and JSON only. Reanimated, svg, document-picker and file-system are already native. `VIBRATE` is already in the Android manifest (Expo's default template adds it, and `blockedPermissions` does not remove it). No change to `package.json`, `app.json`, `app.config.js` or `eas.json`, so the runtime fingerprint is unchanged. |
| **B** | Next sound; vibrate on Next on iOS (and Android moved to expo-haptics); background music (files, links, built-in tracks) | **New store build**, both platforms | Adds 2 native packages, `expo-audio` and `expo-haptics` (fingerprint change), plus the `expo-audio` config plugin in `app.json`. No new permissions and no iOS background-audio mode (config below). |
| **C** | Education level; topic templates per subject per level (bundled, offline); locked template content; paid level reset; template exams of 15–50 random questions | OTA (JS, JSON, a SQLite migration) **after Ed OKs D-C1**; content production (T-C3) gates the release | A migration is JS (`src/db/migrations`), so it is OTA-safe, but Ed's rule needs his OK for each one. No native change. |

What changes the fingerprint (and so needs a store build):
- a new native package;
- any `package.json` scripts change (memory: OTA fingerprint gotcha);
- an `app.json` or `app.config.js` plugin or setting change;
- `eas.json`;
- iOS `UIBackgroundModes`;
- Android permissions.

Phase A touches none of these. Phase B touches the first and third.

---

## Decisions (defaults taken; Ed can overturn any)

### Daily inspiration
- **D-A1 Content.** About 120 Bible verses plus about 100 motivational quotes, bundled as JSON (about 90 KB in total, shipped by OTA).
  - Verses are chosen for encouragement, perseverance, peace and wisdom. No judgement, violence or doctrinal-dispute passages; copywriter curates and legal-compliance reviews.
  - English uses the **World English Bible (WEB)**: public domain, modern English and readable for 11+. The name "World English Bible" may only label unaltered text, so the text is copied verbatim from eBible.org.
  - **Tagalog** uses **Ang Dating Biblia (1905)**, which is public domain (published before 1923). It uses old spelling ("Dios", "sapagka't"), so it is opt-in.
  - **Not** used: Ang Biblia 1978/2001 and Magandang Balita Biblia (copyrighted by the Philippine Bible Society). Also not KJV, because its Crown patent applies in the UK and the WEB is easier to read.
  - Quotes are **original lines written by copywriter** (no attribution), plus at most 20 verified lines from public-domain Filipino and historical figures (for example Rizal and Mabini; PH copyright is life + 50 years). Each sourced quote needs a primary source, to avoid misattribution.
- **D-A2 Settings and defaults.**
  - Daily inspiration: **on**.
  - Show: **Both** (choices are Bible verses / Motivational quotes / Both).
  - Show it (Ed, 18 Dec, replaces "How often"): **Every time I open the app** by default, or **Once a day**. Verses were dropped the same day, so there is no Show or Verse language choice: quotes only. The row is hidden while the switch is off. A second row, "See the current quote", opens the current quote on demand and works even with the switch off.
  - Verse language: **English**, with Tagalog (1905) as the other choice.
  - The card itself has a quiet "Change or turn off" link that opens Settings, so a non-Christian user is one tap from quotes only.
  - **Look (Ed 18 Dec):** a white background (`color.surface`), with the Reviewer app logo (`AppIconTile`, the tile with the yellow REVIEWER sash) at the top instead of an icon. Below it: the text, the reference or author, "Let's go" (`Button`), and the quiet link.
- **D-A3 When it shows.**
  - Only when the session is `signed_in`, the tour is not running and the setting is on.
  - An "open" is: a cold launch; a sign-in; or a return to the foreground after **30 minutes or more** in the background.
  - "Every time I open the app" shows on every open. "Once a day" shows on the first open of a Manila day only (`lastShownDay`, server clock): closing the card and reopening the app the same Manila day shows nothing. The choice never changes which quote is shown (D-A11).
  - It is skipped on the session in which setup has just finished and the tour auto-starts. The tour wins.
  - If the OTA restart modal is up, the OTA modal stays on top.
- **D-A4 No repeats.** Every bundled quote is shown once before any repeats (the history is the ids shown in the current cycle, newest first; a new cycle never opens with the quote shown last).
- **D-A11 The quote lasts 12 hours (Ed, 18 Dec).** A quote stays the current one for **12 hours after it was first shown**, not for the Manila day. At 11 h 59 min the same quote shows; at 12 h a new one is picked (no-repeat cycle as in D-A4). The time is measured on the server clock (`serverNow()`), so changing the phone's clock cannot skip or extend it. Switching between "Every time I open the app" and "Once a day" never changes the quote. Stored as `quoteShownAt` (epoch ms, server clock) beside `lastShownDay`, which keeps only the once-a-day gate. A missing or invalid `quoteShownAt`, as in a file from before this rule, means there is no current quote and a new one is picked. A repeat show of the current quote writes nothing except `lastShownDay` when the Manila day has moved on. "See the current quote" shows the current quote, or picks a new one when the 12 hours have passed.

### Exam extras
- **D-A5 Confirm before spending points.** One new setting, "Ask before using points", default **on**. It covers:
  - Create & start;
  - Schedule exam;
  - Retake on the exam detail;
  - the three Results retakes (all / missed / flagged).

  Starting an already-paid scheduled or waiting exam is not a charge, so it is not asked.
- **D-A6 Checking moment.** "Checking your answers" setting, default **on**. It shows for **3 s**, only when Results is opened straight from Submit (route param `justFinished=1`), never from history. The attempt is saved *before* the wait, so killing the app mid-wait loses nothing.
- **D-A7 Passing and confetti.**
  - "Passing score" setting, default **75%** (DepEd's and PRC's usual passing mark), editable from 50% to 100% in steps of 5.
  - "Confetti when I pass" setting, default **on**.
  - A pass means `score * 100 >= passingPercent * totalPoints`, judged once when Results is revealed after Submit.
  - **No confetti while essays are still unmarked** (the score is not final). Marking essays later does not fire it.
  - With reduced motion on (`useReducedMotion`), there is no confetti. Screen readers hear "You passed" either way.
- **D-A8 Vibrate on Next.** Default **on**. Phase A: Android only, a 20 ms `Vibration.vibrate`. The row is hidden on iOS, because iOS ignores the duration and buzzes for about 400 ms. Phase B: expo-haptics on both platforms (`selectionAsync` on iOS, `performAndroidHapticsAsync(Clock_Tick)` on Android). iOS Low Power Mode silences haptics; that is acceptable.
- **D-A9 Exam size (Ed, 17 Dec, final).**
  - **An exam the user makes from their own topic: at most 100 questions.** This is **already built on both sides**, so there is no task:
    - the app: `MAX_EXAM_ITEMS = 100` and `findMaxExamItems` in `src/lib/pointUnits.ts`; an exam takes every question of the topic, and 100 at random when the topic has more; `ExamCostStrip` says "100 of N questions, picked at random";
    - the API: `ChargeExamRequest` has `item_count` `integer:strict|min:1|max:100`, and `ExamChargeTest::test_item_count_must_be_1_to_100_and_the_key_a_uuid` asserts the 101 error;
    - SQLite: `exams.item_count CHECK (item_count BETWEEN 1 AND 100)`.

    QA re-checks this in T-A8.
  - **An exam from a template topic: 15–50 questions picked at random** (Phase C, D-C9). It is below the API's 100, so the API is unchanged.
  - Retakes are unchanged: a whole retake uses the source attempt's count; missed and flagged retakes use their own count.
- **D-A10 Next sound (Phase B).** "Sound on Next" setting, default **off** (people review in quiet rooms). It is a short in-house tick (made with ffmpeg, so there is no licence; about 6 KB m4a) at 60% volume. It obeys the iPhone silent switch unless music is playing (D-B4).

### Music (Phase B)
- **D-B1 Sources.**
  1. **Songs on the phone**, picked with `expo-document-picker` (`type: 'audio/*'`) and copied into `Documents/music/<uuid>.<ext>`. At most 25 MB per file and 30 files.
     - iOS shows the **Files app only**. Songs in the Apple Music library cannot be picked: that needs a different native API plus a permission, and DRM tracks cannot be played at all. Say so in the help line.
     - Android shows Audio and Downloads with no permission (it uses the system picker).
  2. **Direct links**: `https://` URLs to an audio file (mp3, m4a, aac, wav; ogg on Android only), streamed and never downloaded, so they need the internet.
     - **YouTube, Spotify, Apple Music, SoundCloud and Facebook links are refused up front, by host name**, with a plain message.
     - Technically, they are web pages, not audio files, and their audio is DRM-protected or streamed through their own players.
     - Their terms also forbid it: YouTube's terms forbid separating its audio from the video and playing it outside its player, and Spotify only allows playback through its own SDK, for Premium users. Doing it anyway would risk App Store guideline 5.2.3 and Play policy rejection.
     - `http://` is refused (ATS and Android cleartext rules).
  3. **Built-in tracks**: 3 calm solo-piano recordings, bundled.
     - Only **CC0 or Public Domain Mark** recordings of public-domain works (for example Musopen recordings of Satie, Debussy and Chopin, which Wikimedia tags PDM 1.0). **legal-compliance to verify each file's tag.** No CC BY-NC (the app is commercial) and no Pixabay or "royalty-free" licences that forbid standalone redistribution.
     - They are credited in Settings › Music › "About the built-in tracks", with title, performer, source and licence.
     - **Bundle cost:** about 4 min each, AAC 64 kbps stereo ≈ 0.5 MB/min, so **about 6 MB** in total. They go into the store build, not an OTA, so phones don't download 6 MB in an update.
- **D-B2 Where it plays.**
  - **Only on the exam (take) screen, in the foreground.** It starts when the take screen opens, if "Music during exams" is on.
  - It pauses when: the app backgrounds; the exam clock is paused; the Quit dialog is open.
  - It resumes when those end, if it was playing before.
  - It fades out (500 ms) and stops when the take screen closes (quit or submit).
  - **No iOS background-audio mode and no Android media foreground service** (`enableBackgroundPlayback: false`). That avoids App Review guideline 2.5.4 questions and a Play foreground-service declaration.
- **D-B3 Ads.** Rewarded ads show only on `/points/earn`, which can't be reached from the take screen, so music and ads never overlap. The take screen re-applies the audio mode each time it mounts, in case the AdMob SDK changed the iOS audio session.
- **D-B4 Mixing.**
  - While our music plays: `interruptionMode: 'doNotMix'` (other apps' music pauses, as any player does) and `playsInSilentMode: true` (the user chose to hear it).
  - While our music is off: `'mixWithOthers'` and `playsInSilentMode: false`, so the Next tick never stops the user's own Spotify and obeys the silent switch.
  - The Next tick plays from its own small player over the music. Mode set on take mount; `mixWithOthers` restored on unmount.
- **D-B5 Controls.**
  - **Exam screen:** a music-note icon button in `TakeHeader`, shown only when music is on. It shows a small playing dot and opens a `Sheet` "mini-player" with: track title; previous; play/pause; next; shuffle; repeat (off / all / one; default **all**); and "Turn music off for this exam".
  - There is no always-visible strip, because it would cost question space on small phones and above the keyboard.
  - **Settings › Music** (a pushed screen, `app/settings/music.tsx`): music on/off (default **off**); the track list (add from phone, add link, remove; built-ins each have a switch); shuffle (default **off**); repeat; "About the built-in tracks".
  - There is no volume slider: the phone's volume buttons control it.
- **D-B6 Storage.**
  - The track list lives in the preferences JSON file: titles, relative paths and URLs. It is never uploaded.
  - Files in `Documents/music/` are removed by the hand-over erase and by uninstall.
  - They are **not** in backups (as with study files). This is said on the Music screen.
- **D-B7 Packages.**
  - `npx expo install expo-audio expo-haptics`, with the `app.json` plugin `["expo-audio", { "microphonePermission": false, "recordAudioAndroid": false, "enableBackgroundPlayback": false, "enableBackgroundRecording": false }]`. Without these options the plugin adds `RECORD_AUDIO`, a microphone prompt string and background audio by default.
  - Why expo-audio: expo-av is gone in SDK 57, and expo-audio is Expo's player.
  - Why expo-haptics: real light haptics on iOS.
  - **Do not add `expo-asset` to `package.json`** (it is already a transitive dependency; standing rule). Check this after install.

---

## Scope

**In (A).**
- Preferences file and Settings groups.
- Daily inspiration card and its content.
- Charge confirmations.
- Checking moment, passing mark and confetti.
- Android vibrate on Next.
- A QA re-check of the existing 100 limit.

**In (B).**
- expo-audio and expo-haptics.
- Next sound and iOS haptics.
- Music: files, links, built-ins, mini-player Sheet and Settings › Music.

**In (C), after Ed's OKs.** Education level (server, paid reset), template import from Add topic, locked template content, template exams of 15–50 random questions (section C below).

**Out (later, one line each).**
- Lock-screen music controls and background play.
- A volume slider.
- Picking from the Apple Music or Spotify library.
- Playlists or folders.
- Sharing a verse as an image.
- Verse-of-the-day notifications.
- Confetti or celebration on retakes from history.
- Per-exam music choice.
- Templates served from the API, or any template data in reviewer-api's database (Ed 18 Dec). The education level is the only Phase C server field.
- Templates inside onboarding's first-topic step.
- Question difficulty of any kind (Ed 18 Dec: no Easy/Medium/Hard).

---

## Acceptance criteria

### Preferences (A)
- [ ] On a fresh install, every new setting shows its default (D-A2, D-A5–D-A8) without any read error. A corrupt or partly written `preferences/settings.json` loads as the defaults for the broken fields and keeps the valid ones.
- [ ] Changing any switch and killing the app keeps the change. The hand-over erase deletes the preferences file and the `music/` folder. Plain sign-out keeps both.

### Daily inspiration (A)
- [ ] **Given** the setting is on, set to "Once a day", and nothing has been shown today (Manila, server clock), **when** the user cold-launches the app signed in, **then** a full-screen card shows one entry, centred, with "Let's go". Tapping "Let's go" (or the Android back button) reveals Home. Closing the card and opening the app again the same Manila day shows nothing.
- [ ] The same, set to "Every time I open the app": the card shows on a cold launch, after a sign-in, and on a return from the background after 30 minutes or more. It does not show on a return under 30 minutes.
- [ ] Changing the phone's date or time zone does not make it show again or skip a day (server clock).
- [ ] The quote is the same on every show for 12 hours after it was first shown (11 h 59 min: the same), and a new one at 12 hours, even across Manila midnight. Switching the show choice does not change it. Changing the phone's clock does not move the 12 hours.
- [ ] "See the current quote" opens the current quote, with Daily inspiration on or off.
- [ ] With "Bible verses" set, only verses show (with reference and translation, e.g. "Philippians 4:13 · WEB"). With "Motivational quotes" set, only quotes show. With "Both" set, either may show. With "Tagalog" set, verses show the 1905 text and quotes stay as written.
- [ ] No entry repeats until the pool is used up (60-id window).
- [ ] The card does not show on: sign-in, setup or hand-over screens; the required-update screen; while the tour runs; or on the session in which setup has just finished. If the OTA restart modal is up, it stays on top.
- [ ] Offline: it works identically. The card never blocks: the bundled content can't fail to load.
- [ ] The card is white, with the Reviewer app logo at the top and no other icon.
- [ ] A11y: the text is the first focused element, "Let's go" is at least 44 pt, and large text wraps (scroll if needed).
- [ ] Turning it off in Settings: it never shows again until turned back on.

### Exam extras (A)
- [ ] **Given** "Ask before using points" is on, **when** the user taps Create & start, Schedule exam, Retake (detail) or any Results retake, **then** a confirm dialog shows: the item count, the price in points and the balance after. Only Confirm starts the existing charge flow; Cancel spends nothing. A double tap on Confirm charges once (the existing idempotency key, and the button busy while `flow.isBusy`). With it off, there is no dialog, as today.
- [ ] Offline after Confirm: the existing offline sheet appears, unchanged.
- [ ] Submit → Results with "Checking your answers" on: a "Checking your answers…" state shows for 3 s (± 0.2 s), then the results. Opening Results from history: no wait, no confetti. With it off: no wait.
- [ ] Leaving or killing the app during the wait: the attempt is already finished and saved, and Results opens normally later. The timer is cleared on unmount.
- [ ] Passing at the default 75%: 15/20 shows confetti and 14/20 shows nothing. A 0-point total never passes. With essays pending: no confetti. With reduced motion on: no confetti, and a screen-reader announcement "You passed". With confetti off: no confetti.
- [ ] Confetti: about 40 pieces, about 2.5 s, plays once, touches pass through it (`pointerEvents="none"`), and nothing is left after it ends or on unmount.
- [ ] Passing score: editable from 50% to 100% in steps of 5. Changing it affects only the next reveal.
- [ ] Android, "Vibrate on Next" on: a short pulse on each Next question (not Previous, not Finish, not question-map jumps). Off: none. iOS in Phase A: the row is not shown.

### 100-question limit (A, re-check only; already built)
- [ ] An own topic with 140 questions makes a 100-item exam (shows "100 of 140 questions, picked at random") and charges 25 points.
- [ ] A direct `POST /v1/exams/charge` with `item_count: 101` returns 422 `validation_failed` with an `item_count` error (the existing API test).

### Music and sound (B)
- [ ] "Sound on Next" on: a tick on each Next, over our music if it is playing. With our music off and Spotify playing in the background, Spotify keeps playing. On an iPhone with the silent switch on and our music off: no tick.
- [ ] Music on, take screen opens: playback starts with the first enabled track (or a random one with shuffle on). Next/previous/shuffle/repeat behave as labelled. Repeat one loops; repeat off stops after the last track.
- [ ] Background the app: music pauses and resumes on return. Pause the exam clock, or open Quit: music pauses. Submit or quit: it fades and stops. Results and every other screen are silent.
- [ ] Add from phone: an mp3 or m4a up to 25 MB is copied and plays offline. A file over 25 MB or a 31st file is refused with a message. A file that can't be decoded is marked "Can't play" and skipped.
- [ ] Add link: `https://…/x.mp3` plays online. Offline, it is skipped with the note "Needs internet". YouTube, Spotify and other listed hosts are refused instantly with the plain message. `http://` is refused. A link that fails to load within 10 s is skipped and marked.
- [ ] No track playable (all fail, or none enabled): a quiet note in the Sheet. The exam is never blocked or slowed.
- [ ] Phone call or Siri interruption: music pauses and does not auto-resume into a call.
- [ ] No microphone permission prompt and no `RECORD_AUDIO` in the built manifest. No `UIBackgroundModes` audio entry in the built Info.plist.
- [ ] Built-in tracks: credits screen lists each with its licence.

---

## Data model

### Phases A and B: no SQLite change
One JSON file, `Documents/preferences/settings.json`, written whole through a `.tmp` file and a move, behind a serial queue. It copies `studyFiles.ts` exactly. It is not in backups, and the hand-over erase deletes it.

```ts
// src/features/preferences/preferenceTypes.ts
export type InspirationContent = 'verses' | 'quotes' | 'both';
export type InspirationFrequency = 'daily' | 'every_open';
export type VerseLanguage = 'en' | 'tl';
export type InspirationPrefs = {
  isOn: boolean;                     // default true
  content: InspirationContent;       // default 'both'
  frequency: InspirationFrequency;   // default 'daily'
  verseLanguage: VerseLanguage;      // default 'en'
  lastShownDay: string | null;       // Manila 'YYYY-MM-DD' from serverNow(): the once-a-day gate
  quoteShownAt: number | null;       // epoch ms, server clock: when the current quote was first shown (it lasts 12 hours, D-A11)
  lastShownAt: number | null;        // epoch ms, server clock
  recentIds: string[];               // newest first, at most 60
};
export type ExamFeelPrefs = {
  isChargeConfirmOn: boolean;        // default true
  isCheckingMomentOn: boolean;       // default true
  isConfettiOn: boolean;             // default true
  passingPercent: number;            // default 75; integer 50..100, multiple of 5
  isNextVibrationOn: boolean;        // default true
  isNextSoundOn: boolean;            // default false (used from Phase B)
};
export type MusicTrack = {
  id: string;                        // randomUUID
  kind: 'file' | 'link';
  title: string;                     // file name without extension, or the link's last path part; max 120
  source: string;                    // 'music/<uuid>.m4a' (relative to Documents) or an https URL
  isOn: boolean;
  addedAt: number;
};
export type RepeatMode = 'off' | 'all' | 'one';
export type MusicPrefs = {
  isOn: boolean;                     // default false
  tracks: MusicTrack[];              // user tracks, max 30 files (links uncapped up to 100 entries)
  disabledBuiltinIds: string[];      // built-ins are always listed; this turns some off
  isShuffleOn: boolean;              // default false
  repeat: RepeatMode;                // default 'all'
};
export type Preferences = { version: 1; inspiration: InspirationPrefs; exam: ExamFeelPrefs; music: MusicPrefs };
```

### Phase C: one SQLite migration (needs Ed's OK, D-C1)
See section C.

## Local module interfaces (single source of truth for builders)

```ts
// src/features/preferences/preferenceFiles.ts   (copy of studyFiles.ts)
export function readPreferences(): Promise<Preferences>;
export function updatePreferences(update: (current: Preferences) => Preferences): Promise<Preferences>;
export function deleteAllPreferenceFiles(): void;           // called next to deleteAllStudyFiles() in session.ts
// src/features/preferences/preferenceParsing.ts
export function parsePreferences(text: string | null): Preferences;   // field-by-field fallback to DEFAULT_PREFERENCES
// src/features/preferences/hooks/usePreferences.ts  (query-cache pattern of study/queries.ts; no refetch after save)

// src/features/inspiration/
export type InspirationEntry =
  | { id: string; kind: 'verse'; reference: string; text: { en: string; tl: string } }
  | { id: string; kind: 'quote'; text: string; author: string | null };
export type OpenKind = 'cold_launch' | 'sign_in' | 'resume';
export function shouldShowInspiration(prefs: InspirationPrefs, open: { kind: OpenKind; awayMs: number }, now: number, isTourRunning: boolean): boolean;
export function pickInspiration(entries: readonly InspirationEntry[], prefs: InspirationPrefs, random: () => number): InspirationEntry;
// content/verses.json, content/quotes.json (generated by scripts/build-inspiration.mjs from the eBible.org source files + copywriter's list; committed output)

// src/features/exams/passingScore.ts
export function isPassingScore(score: number, totalPoints: number, passingPercent: number): boolean;

// Phase B: src/features/music/
export type PlayableTrack = { id: string; title: string; kind: 'builtin' | 'file' | 'link'; source: number | string };
export function listPlayableTracks(prefs: MusicPrefs): PlayableTrack[];
export function nextTrackIndex(current: number, count: number, repeat: RepeatMode, order: readonly number[]): number | null;
export function checkMusicLink(url: string): { ok: true; url: string } | { ok: false; reason: 'not_https' | 'streaming_service' | 'invalid' };
export function useExamMusic(isScreenActive: boolean, isClockRunning: boolean): ExamMusicControls;  // one player, released on unmount
// src/features/exams/nextFeedback.ts
export function playNextFeedback(prefs: ExamFeelPrefs): void;   // A: Android Vibration only; B: expo-haptics + tick player
```

## Screens and files touched

| Area | Files |
| :- | :- |
| Root | `app/_layout.tsx`: mount `<DailyInspirationHost />` next to `TourHost`, signed-in only |
| Inspiration | new `src/features/inspiration/{shouldShowInspiration,pickInspiration}.ts`, `components/{DailyInspirationHost,InspirationCard}.tsx`, `hooks/useDailyInspiration.ts`, `content/*.json`; `scripts/build-inspiration.mjs` (a dev script, not in `package.json` scripts) |
| Settings | `app/settings/index.tsx`: add `DailyInspirationSection` and `ExamExtrasSection` after `StudyGoalsSection`, and (B) a "Music" row → `app/settings/music.tsx`; `src/features/account/session.ts` erase |
| New exam | `useCreateExam.ts` (confirm before `begin`), `app/exam/new.tsx` (mount the confirm) |
| Retake | `useExamRetake.ts`, `useResults.ts`, `ResultsFooter.tsx` (confirm before `begin`) |
| Take | `TakeFooter.tsx`/`useTakeSession.ts` (`playNextFeedback` on Next), `useTakeSession.finish` (route param `justFinished: '1'`), (B) `TakeHeader.tsx` music button, `TakeExamSession.tsx` mini-player `Sheet` |
| Results | `app/exam/[id]/results.tsx`, new `components/{CheckingAnswers,ConfettiBurst}.tsx`, `hooks/useResultsCelebration.ts` |
| Icons | `src/components/Icon.tsx`: `music` (music-note-outline), `pause`, `skipNext`, `skipPrevious`, `repeat`, `repeatOnce`, `sparkle` |
| B native | `package.json` (expo-audio, expo-haptics), `app.json` plugin, `assets/music/*.m4a`, `assets/sounds/next-tick.m4a` |

---

## Copy (Phase A, T-A2, 18 Dec 2026)

Voice: `docs/brand/voice.md` ("Reviewer inspiration and exam feel words"). Calm, second person, no contractions in the app (one exception: Ed's "Let's go"), no pressure, no pass promises. Strings live in the code files named below and were edited in place.

### Daily inspiration card (`src/features/inspiration/inspirationWords.ts`)
| Key | Text | Notes |
| :- | :- | :- |
| `inspiration.eyebrow.verse` | VERSE FOR TODAY | Small caps line above a verse |
| `inspiration.eyebrow.quote` | QUOTE FOR TODAY | Was "THOUGHT FOR TODAY"; now matches the Settings word "Quotes" |
| `inspiration.continue` | Let's go | Button. Spec wording kept |
| `inspiration.settingsLink` | Change or turn off in Settings | Quiet link. Also the screen reader label, so it names where it goes |

### Settings: Daily inspiration (`preferenceWords.ts`, `DailyInspirationSection.tsx`)
| Key | Text |
| :- | :- |
| `settings.inspiration.title` | Daily inspiration |
| `settings.inspiration.hint` | A short verse or quote when you open the app. |
| `settings.inspiration.show` | Show: Bible verses / Quotes / Both |
| `settings.inspiration.frequency` | How often: Once a day (hint: The first time you open the app each day.) / Every time I open the app (hint: Also when you come back after 30 minutes or more.) |
| `settings.inspiration.translation` | Bible translation: World English Bible (hint: Modern English.) / Ang Dating Biblia (Tagalog) (hint: Tagalog, 1905 spelling. Quotes stay in English.) |
| `settings.inspiration.summary` | Off, or "Both · Once a day" (unchanged) |

### Settings: Exam feel (`ExamExtrasSection.tsx`, `PassingMarkDialog.tsx`)
| Key | Text |
| :- | :- |
| `settings.examFeel.title` | Exam feel |
| `settings.examFeel.confirm.label` / `.hint` | Ask before using points / Asks first before an exam, a schedule or a retake uses points. |
| `settings.examFeel.checking.label` / `.hint` | Checking your answers / A 3-second pause before your results show. |
| `settings.examFeel.confetti.label` / `.hint` | Confetti when I pass / A small celebration when your score reaches your passing mark. |
| `settings.examFeel.vibration.label` / `.hint` | Vibration on Next / A short buzz each time you go to the next question. (Android only; unchanged) |
| `settings.examFeel.passingMark.label` | Passing mark (value "75%") |
| `settings.passingMark.title` | Passing mark |
| `settings.passingMark.subtitle` | A score at or above this counts as a pass. Pick the mark you are aiming for. |
| `settings.passingMark.unit` | percent (unchanged) |
| `settings.examFeel.summary` | "Asks first · Checking · Confetti · Vibration · Pass at 75%" (unchanged) |

### Confirm before using points (`SpendConfirmModal.tsx`)
| Key | Text | Notes |
| :- | :- | :- |
| `spend.title.create` | Create this exam | Statement, not a question, so it does not repeat Ed's question |
| `spend.title.schedule` | Schedule this exam | |
| `spend.title.retake` | Retake this exam | |
| `spend.body` | This uses 5 points for 20 items. Are you sure you want to proceed? | Cost first, then Ed's fixed sentence. "1 item" for exactly 1 |
| `spend.no` / `spend.yes` | No / Yes | Ed's fixed wording |

### Checking and results (`CheckingAnswers.tsx`, `useResultsCelebration.ts`)
| Key | Text | Notes |
| :- | :- | :- |
| `checking.title` | Checking your answers… | Unchanged |
| `checking.subtitle` | This only takes a moment. | Unchanged |
| `results.passed.announce` | You passed | Screen reader line (unchanged; a test asserts it) |
| `results.passed.remark` | galing! you passed | Handwriting remark on the navy band. "galing!" lower case, as the voice guide says |
| `results.passed.banner` | You passed. You scored 80% and your passing mark is 75%. | Numbers filled from the attempt |
| `results.notPassed.remark` | keep going, every review helps | Replaces "so close, keep going", which is wrong at a low score |
| `results.notPassed.banner` | Not at your passing mark yet. You scored 40% and your mark is 75%. Look at what you missed, then try again when you are ready. | No "failed"; says what to do next |
| `results.notPassed.announce` | Not at your passing mark yet | Proposed screen reader line |

The real Results screen shows neither the passed nor the not-passed banner today, and announces only "You passed". Showing them needs the verdict exposed from `useResultsCelebration` (code change for T-A6); the mock preview shows the final words.

### What's New (proposed, not wired)
Daily inspiration: a short verse or quote when you open the app, if you want it. New in Settings: ask before using points, a short pause while your answers are checked, confetti when you pass, and your own passing mark.

### Content (`src/features/inspiration/content/`)
- `references.txt`: 122 references, grouped by perseverance, wisdom and learning, peace, rest, courage and hope. One or two verses each.
- `quotes.source.json`: 100 original quotes, at most 125 characters each, no author. About 8 have a Filipino touch (kaya mo 'yan, tiwala lang, pahinga muna, bayanihan, sige lang, pagod ka na ba). None promise a result.

## Risks

| Risk | Mitigation (default) |
| :- | :- |
| **App Review: religious content** (guideline 1.1.1 is about content that is offensive, not religious). Non-Christian users may object. | Verses are optional, there is a one-tap "Change or turn off" link on the card, "Both" can switch to quotes only, and the curated list avoids divisive passages. The App Store description says "optional daily verse or quote". |
| **App Review 2.5.4 / 5.2.3: music from links** | Foreground only, no background mode; direct audio files only; streaming-service hosts refused; nothing is downloaded from links. The Notes for Review line says: "Music plays the user's own files or direct links while taking an exam". |
| **Copyright**: verses, quotes, tracks | Only WEB and ADB 1905 (PD), original quotes, and CC0/PDM recordings. legal-compliance signs off each source before build (T-A1, T-B1). A credits screen lists them. |
| **User-supplied music copyright** | Files stay on the phone and are never uploaded or shared; links are streamed as the user's own choice. A line in Terms (legal-compliance). |
| **Kids 11+**: verse or quote content | Copywriter and legal-compliance review every entry for age-appropriateness. No violence, sexual content or fear-based lines. |
| **Breaking the charge flow** with the confirm dialog | The confirm sits *before* `begin`. The charge flow and idempotency are untouched. QA reruns the existing charge-flow tests. |
| **Startup clutter**: inspiration plus tour, OTA modal, notices bell | The fixed precedence in D-A3, tested. |
| **Music player leaks or plays on after leaving** | One player per take screen (`useAudioPlayer`, released on unmount); AppState cleanup; QA's device script covers leave, kill and interruptions. |
| **Store build timing**: iOS 1.0 (9) in review | Phase B waits for 1.0 approval; Android Phase B can go to Play testing first. Phase A iOS OTA waits for approval. |
| **6 MB bundle growth** | 64 kbps AAC, 3 tracks; stated. |

---

## Tasks

Order: legal and copy → design → build → QA → review → tests. Parallel groups are marked ∥.

### Phase A (OTA)
| # | Owner | Task | Done when |
| :- | :- | :- | :- |
| T-A1 ∥ | legal-compliance | Approve WEB, ADB 1905 and the public-domain-quote rule; a short credits text; one Terms line on user music (for B) | A written note in this spec with each source URL and licence; "legal-compliance to verify" items are closed |
| T-A2 ∥ | copywriter | All Phase A strings (card, settings rows and hints, confirm dialogs ×5, checking line, passing words, What's new line); curate 120 verse references; write about 100 quotes (≤ 160 characters each) | A copy table in this spec; `content/references.txt` and `content/quotes.source.json` handed over |
| T-A3 ∥ | ui-ux-designer | Card (white, app logo), the two Settings groups, the confirm modals, the checking state, the confetti look — all from existing components | A UI/UX section here naming each component and spacing token |
| T-A4 | mobile-react-native | Preferences file, parsing and hooks; the two Settings sections; erase hook; Android vibrate on Next | Unit tests for parse fallback and update queue; switches persist; erase removes the file |
| T-A5 | mobile-react-native | Inspiration content script and JSON, `shouldShowInspiration`, `pickInspiration`, `DailyInspirationHost` | Unit tests for every rule in D-A3/D-A4 (server-clock day, 30 min, tour skip); verse text matches eBible.org byte for byte (a test on 5 samples) |
| T-A6 | mobile-react-native | Charge confirmations (5 entry points), checking moment, passing score, confetti (reanimated, reduced motion) | Tests: confirm gates `begin`; `isPassingScore` table; the existing charge-flow tests stay green |
| T-A8 | qa-tester → code-reviewer → test-runner | Test plan and Android device script for all of Phase A, including the 100-limit re-check; review; `typecheck`, `lint`, `test`, `check:ui` | All acceptance criteria for A ticked on an Android device; all four commands pass |

### Phase B (store build)
| # | Owner | Task | Done when |
| :- | :- | :- | :- |
| T-B1 ∥ | legal-compliance | Pick 3 CC0/PDM piano recordings; check each file's tag; credits text | 3 files with source URL and licence in this spec |
| T-B2 ∥ | copywriter + ui-ux-designer | Music strings (Settings › Music, Sheet, refusal messages, iOS Files-only help, credits); the mini-player Sheet and Music screen design | Copy table and UI section added here |
| T-B3 | mobile-react-native | Install expo-audio and expo-haptics with the plugin config in D-B7; Next tick (made in-house) plus haptics on both platforms | Prebuild shows no `RECORD_AUDIO`, no mic string, no audio background mode; `expo-asset` is not in `package.json` |
| T-B4 | mobile-react-native | Music: sources, link check, file copy and caps, `useExamMusic`, header button, Sheet, Settings › Music, audio-mode switching (D-B4), lifecycle (D-B2) | Unit tests for `checkMusicLink`, `nextTrackIndex` (shuffle and repeat), caps; there are no leaks on unmount |
| T-B5 | qa-tester → code-reviewer → test-runner | Device script on iOS and Android: silent switch, Spotify in the background, a call, backgrounding, offline links, a bad file | All acceptance criteria for B pass on both devices |
| T-B6 | Ed | Store build (version per Ed's rule), Play testing, then App Store after 1.0 is approved; update store privacy (no change expected: files stay on the phone) | Builds are in testing |

---

## C. Topic templates by education level (Phase C, after Ed's OKs)

### Goal
A student or reviewee starts reviewing in under a minute. They set their level once (required in onboarding), then tap Add topic → "Import a template", tick the questions they want and import. They then make an exam of 15–50 random questions. Every template exam is charged like any exam (D-C5).

**Outcome.** A new High School user imports "High School · Mathematics" with all 60 items ticked, and creates a 20-item exam, in under a minute.

### Ed's rules (17–18 Dec, final)
1. An exam from the user's own topic: at most 100 questions (D-A9, already built). **A template exam: 15–50 questions picked at random.** There is **no Easy/Medium/Hard anywhere** (Ed 18 Dec).
2. **Copy on use, with locked content (Ed 18 Dec).**
   - Imported template questions **cannot be edited or deleted**, and a topic made from a template **cannot be deleted**.
   - The user **can add their own questions** to it; those are fully editable and deletable.
   - Template content goes away only by the paid level reset, the account delete or the hand-over erase.
   - **This overrides the standing "user controls everything" rule for template content; Ed decided it explicitly.**
3. Topics are **per subject per education level**, reusing gradely-app's taxonomy.
4. Content is authored at dev time, AI-assisted, as **original items aligned to public curriculum competency lists**. Nothing is copied from websites, books or reviewers. Every item goes through a verification pass. It is bundled JSON, fully offline, shipped by OTA. **No server catalogue.**
5. **Board exam** practice questionnaires are charged like every exam (D-C5). Items are original and aligned to the public PRC Tables of Specifications. No recalled or leaked board questions.
6. **Confirmations are simple modals** (`ConfirmDeleteModal`, `NoticeModal`), never full screens.

### Taxonomy (reused from gradely-app, read only)
- Levels: gradely-app's `EducationLevel = 'elementary' | 'high_school' | 'college'` and its labels (`src/data/mock.ts` `levelLabels`, the same keys Resources filters by in `src/features/resources/catalog.ts`). Reviewer adds two levels:
  - **`board_exam`** ("Board exam / Licensure"): its own level, because reviewees are a core audience and their topics follow PRC/CSC tables, not school subjects.
  - **`other`**: the template list shows every level, grouped.
- Subjects per level: gradely-app's `suggestedSubjects` (`src/data/mock.ts`):
  - **Elementary**: Filipino, English, Mathematics, Science, Araling Panlipunan, EsP, MAPEH, EPP.
  - **High School**: the same eight with TLE in place of EPP, plus the SHS core subjects General Mathematics, Earth and Life Science, Oral Communication and Personal Development.
  - **College**: the CHED GE core (UTS, RPH, TCW, MMW, PurCom, Art Appreciation, STS, Ethics, Rizal).
- These are **copied** into `src/features/templates/levelSubjects.ts`, with a header comment naming the gradely-app source. It is a new path, so `check:ui` does not compare it, and gradely-app is not edited.
- Grade 1–3 areas don't apply to 11+ users; a template's `grades` field carries its grade span.
- Board exams: a filter **LET / CSE / Nursing / CPA** inside the Board exam list. Only LET has templates at launch; the others show "Coming soon" (copywriter).

### Decisions
- **D-C1 (Ed: data model). Migration 007**: two nullable columns, additive, no existing data changed, OTA-safe JS.

  | Table.column | Type | Why |
  | :- | :- | :- |
  | `topics.template_id` | `TEXT NULL` | Marks a topic imported from a template. It switches New exam to the 15–50 picker, and makes the topic undeletable. |
  | `topic_questions.template_item_id` | `TEXT NULL` | Marks an imported, locked item: it can't be edited or deleted, and it stops the same item being imported twice into the topic. Null for the user's own questions. |

  - ~~No index on `template_item_id`~~ **Built (database-architect, 18 Dec):** two *partial unique* indexes that hold only template rows (own rows are null and never enter them): `topics__template_id` (one topic per template; also serves the "already imported?" lookup) and `topic_questions__topic_template_item` (`topic_id, template_item_id`: an item at most once per topic). Reason: a locked duplicate could never be deleted, so the database refuses it, not only the app. Both columns also CHECK a length of 1–64.
  - `exams` is untouched (`pick_rule` dropped: random picking needs only the count, which `item_count` and `units_charged` already hold).
  - Backups carry both columns automatically (`readAllLocalTables`). Restoring a v6 backup fills nulls.
  - **gradely-app mirror:** it is *better* than the 17 Dec draft (2 tables touched instead of 3, and no `difficulty` column with a CHECK), but it **still breaks the column-for-column mirror** of `topics` and `topic_questions` with gradely-app. Shared code that runs `SELECT *` or maps rows from those tables needs the two extra fields.
  - The xlsx import/export parity file is **not** changed: imports set null, and the parity golden stays green.
- **D-C2 (Ed: content cost and review).**
  - The launch set (D-C7) is **780 items**, authored by the D-C6 pipeline.
  - Ed's time: spot review of about 10% per template plus every flagged item. That is roughly 120 items, about 3 hours.
  - Model cost is a few dollars, on Ed's own key, at dev time only.
- **D-C3 DECIDED (Ed 18 Dec): templates have no server database; the education level is saved on the server.**
  - Templates and template ids stay bundled in the app and in phone SQLite only. reviewer-api gets nothing about templates.
  - The level is a nullable `users.education_level` column (`elementary | high_school | college | board_exam | other`) in reviewer-api.
    - `GET /v1/me` returns it, with `level_change_points`.
    - **Only `POST /v1/me/education-level` sets it. `PATCH /v1/me` does NOT accept the level** (an unknown field is rejected, or ignored as today).
    - This is an additive migration, so installed builds are unaffected.
  - The app keeps a copy in the preferences file for offline use. The server value wins at sign-in.
  - **Onboarding's level step is REQUIRED, with no Skip** (Ed). It follows gradely-app's onboarding pattern: required steps, resume where left.
    - Existing users with no level get the same required step at their next open (online).
    - Offline with no level: the app opens normally and asks at the next online open. It never locks the app.
    - The first set is free and erases nothing.
  - **Every later change is a paid RESET: 50 points plus erasing study data.**
    - **Erased: topics, questions, exams, attempts, progress, flashcard marks and exam reminders.**
    - **Kept: the account, the profile and photo, the points balance and history, notices, settings (including study settings), Drive/iCloud links, the backup schedule and key, the music library and the tour state.**
    - It uses the new `eraseStudyDataForLevelReset` (below), **not** the hand-over's `eraseLocalDataAndPhotos`, which also wipes the profile, notices, settings, cloud links, backup schedule and key, and study settings (legal, 18 Dec).
    - Choosing the same level again does nothing and costs nothing.
    - **Order: server charge first, then local erase.**
      - `POST /v1/me/education-level` with `{ level }` and an `Idempotency-Key` sets the level and charges 50 points in one DB transaction. `insufficient_points` (402) means nothing changes. Optional `expected_level` (a level or null: the level the app showed at confirm; absent = no check): if it no longer matches the account's level, 409 `level_changed_elsewhere` and nothing changes or is charged. A replayed Idempotency-Key still returns its stored result first.
      - After a 200 the app writes `pendingLevelReset: true` to preferences, erases, then clears the flag.
      - If the app dies mid-erase, the flag finishes the erase at the next open, so it is never charged twice.
    - **ONE confirmation modal (Ed 18 Dec)** (`ConfirmDeleteModal`, `confirmWord={null}`, rust/destructive tone):
      - Title: "Change to College?"
      - Body: the reset text ("Your topics, questions, exams and progress on this phone will be deleted.") plus "Costs 50 points · Balance after X".
      - A "Back up first" link (the existing Drive/iCloud backup).
      - Buttons: **No / Yes**. There is **no type-RESET step**.
      - Not enough points: the same modal shows the shortfall, with Earn / Buy points in place of Yes.
      - **Legal wanted two confirmations; Ed chose one.** The Terms draft (`reviewer-terms-no-refund-and-level-reset-drafts.md`) must still say the reset is final once confirmed, and the modal body says "This can't be undone."
    - The price is a server config value (`REVIEWER_LEVEL_CHANGE_POINTS=50`). In the ledger it is units (200 = 50 points), with a new type `education_level_change` that shows in points history and Reviewer Admin. It spends points in the same order and from the same pools as an exam charge.
    - It needs the internet: offline, the row is disabled with "Connect to change your level".
    - **No refund** for the 50 points or the erased data. Changing back is another paid reset.
    - Tests:
      - API: first set free; a paid change; the same level is a no-op; insufficient points; an idempotent retry (charged once); a concurrent double tap (charged once); an invalid level; `PATCH /me` with `education_level` does not change it.
      - App: the reset erase keeps the profile, photo, notices, settings, cloud links, backup key and study settings; an interrupted erase resumes from the flag.
  - Only the level is stored. The board filter (LET, CSE, …) is a list filter, not account data.
  - It is personal data from users as young as 11, so the privacy policy, the Play Data safety form and the App Store label need a line (T-C4b, done by legal 18 Dec). The account-deletion hard delete covers it because the column sits on `users`.
- **D-C4 (Ed: product). Levels**: Elementary, High School, College, Board exam / Licensure, Other.
- **D-C5 (Ed: money). No free practice (Ed 18 Dec).** Every question, own or template, at every level (LET and the other board exams included), is charged: 0.25 point per item, at most 12.5 points for 50. Template exams use the normal paid path (Yes/No confirm, server charge, `retryPendingCharges`). This replaces the earlier "board templates free" answer.
- **D-C6. Content pipeline** (dev time, never in the app):
  1. **Outline**: public competency codes per template (DepEd MATATAG guides where they apply this school year, otherwise MELCs; SHS core guides; CHED GE course descriptions; the PRC LET Table of Specifications), used only as a list of *what to test*.
  2. **Generate**: the model gets only the competency statement, level and question type, **never any existing question text**. Its output is original items in the template schema, each tagged with its competency code.
  3. **Lint** (a script). Exactly one correct answer; 4 distinct choices; no "all/none of the above"; length limits; Filipino items in Filipino; no real living people; a kid-safety word list; no duplicates within or across templates.
  4. **Second-model check**: a *different* model answers each item blind, and any mismatch with the key flags the item.
  5. **Ed's spot review**: every flagged item plus a random 10% per template. A template ships only when its sample is 100% correct; otherwise it goes back to step 2.
  6. **legal-compliance** checks originality (no copied text, no recalled board items) and the disclaimer.
  7. The output is committed JSON, reviewable in git.
- **D-C7. Launch set (small).** 60 items per template (multiple choice or true/false), so a 50-item exam always has room:

  | Level | Templates (one per subject) | Items |
  | :- | :- | :- |
  | Elementary (Grades 4–6) | English, Filipino, Mathematics, Science | 240 |
  | High School (Grades 7–10) | English, Filipino, Mathematics, Science | 240 |
  | College (GE) | Purposive Communication, Mathematics in the Modern World, Readings in Philippine History | 180 |
  | Board exam: LET | General Education, Professional Education | 120 |
  | **Total** | **13 templates** | **780** |

  - **Size:** about 430 bytes per item gives **about 340 KB raw and about 100 KB gzipped** in the OTA. It is split per level (`src/features/templates/content/<level>.json`) and imported only by the template chooser.
  - **Board order after LET:** CSE (Professional and Sub-professional) → NLE → CPALE, each a later OTA. LET goes first because Reviewer's audience already includes teachers and education students, and the LET tables are public and stable. NLE and CPALE need licensed subject checkers.
- **D-C8. Entry point and import (Ed 18 Dec).**
  - **Add topic** opens a chooser modal: **"Import a template"** or **"Write my own questions"** (the existing New topic dialog).
  - There is no separate Templates screen and no level switch: the list shows **the user's level only** (`other` shows all levels, grouped), plus the LET / CSE / Nursing / CPA filter for Board exam.
  - Tapping a template opens its detail: a **checklist of every question, all ticked by default**, with **Select all / Clear** and the count ticked. The rows are a FlashList, because a template can hold up to 100.
  - **Import** creates a normal topic, in one transaction through the existing topic and question repositories, with **only the ticked questions**. Each gets `template_item_id`, and the topic gets `template_id`. Zero ticked disables Import.
  - **Already imported** (a topic with that `template_id` exists): there is no second copy. The checklist shows the items already in that topic as ticked and disabled ("Already in your topic"). Import adds the newly ticked ones to the existing topic. A locked topic can't be deleted, so a duplicate would be permanent until a reset.
  - Importing is free (topics are free). Template updates never touch imported copies.
- **D-C9. New exam on a template topic.** A count stepper (`StepperField`) runs **15–50, default 20**, or all of them when the topic has fewer than 15. The questions are **picked at random** from the whole topic, the user's own included.
  - A charged exam made offline is repriced as `min(saved, topic count now)`. The count can drop (the user deleted their own questions) and never rises.
  - Own topics are unchanged (D-A9).
- **D-C10. Removed (Ed 18 Dec, D-C5).** There is no free board practice, no free switch and no 0-unit attempt. A board template topic makes its exam from every question of the topic, own additions included, like any template topic.
- **D-C11. Locked content: enforced in the repository and actions layer, not only the UI.**
  - `deleteTopic` refuses a topic with `template_id` (`TemplateContentLockedError`).
  - `updateQuestion`, `deleteQuestion` and any bulk question action refuse rows with `template_item_id`. The SQL `WHERE` clauses exclude them, and the action throws if the row is locked.
  - The UI hides Edit/Delete on locked rows and topics, and shows a "Ready-made" tag.
  - Only `eraseStudyDataForLevelReset`, `eraseAllLocalData` (hand-over and account delete) and backup **restore** remove them.
  - **Restore note:** a restore replaces all topics with the backup's. That is the user's own data, and "Back up first" relies on it, so it is allowed.
- **D-C12. Disclaimer** (copywriter and legal-compliance): "Practice questions written by Gradely. Not affiliated with DepEd, CHED, PRC or CSC. These are not actual board exam questions."

### Local interfaces
```ts
// src/features/templates/templateTypes.ts
export type TemplateLevel = 'elementary' | 'high_school' | 'college' | 'board_exam';   // 'other' is a user choice only
export type BoardExam = 'let' | 'cse' | 'nle' | 'cpale';
export type TemplateItem = {
  id: string;                         // stable, e.g. 'hs-math-0042'; becomes topic_questions.template_item_id
  type: 'multiple' | 'truefalse';
  competency: string;                 // authoring trace, never shown
  question: string;
  choices?: Array<{ text: string; isCorrect: boolean }>;   // multiple: exactly 4, one correct
  answerIsTrue?: boolean;             // truefalse
};
export type Template = {
  id: string;                         // 'hs-mathematics'; becomes topics.template_id
  level: TemplateLevel;
  board: BoardExam | null;            // set only for board_exam
  subject: string;                    // a name from levelSubjects.ts
  title: string;
  grades: string | null;
  version: number;
  items: TemplateItem[];              // 15..100; launch 60
};
export function listTemplatesForLevel(level: EducationLevelChoice, board: BoardExam | null): TemplateSummary[];
export function importTemplateItems(templateId: string, itemIds: readonly string[]): Promise<{ topicId: string; added: number }>;
export function pickRandomQuestionIds(ids: readonly string[], count: number, random: () => number): string[];   // existing pickQuestionIds

// src/features/account/levelReset.ts
export function changeEducationLevel(level: EducationLevelChoice, idempotencyKey: string, signal?: AbortSignal): Promise<LevelChangeOutcome>;
export function finishPendingLevelReset(): Promise<void>;          // runs at launch if pendingLevelReset
// src/db/repositories/localData.ts
export function eraseStudyDataForLevelReset(database: SQLiteDatabase): Promise<void>;
// one transaction: DELETE FROM exams; DELETE FROM topics (children cascade). Leaves profile, notices, settings, drive_link, icloud_link, backup_settings.
// The action around it also runs: cancelAllExamReminders(); delete study/flashcards/* and study/log.json (progress); keep study/settings.json.
```

### Phase C acceptance criteria
- [ ] Onboarding has a **required** step, "What are you reviewing for?", with five single-choice rows and **no Skip**. An existing user with no level gets it at their next online open.
- [ ] Settings › Profile shows "Education level". Changing it opens ONE modal: "Change to <Level>?", the reset text, "Costs 50 points · Balance after X", "Back up first", and **No / Yes**.
  - Yes charges once (the idempotency key; a double tap is charged once), then erases.
  - Afterwards: topics, exams, attempts, progress, flashcard marks and exam reminders are gone. The profile, photo, notices, settings, study settings, cloud links, backup schedule and key, and the music library remain.
  - Killing the app mid-erase: the erase finishes at the next open, with no second charge.
  - Same level: no modal, no charge.
  - Offline: the row is disabled.
- [ ] `PATCH /v1/me` with `education_level` leaves the level unchanged. Only `POST /v1/me/education-level` changes it.
- [ ] Add topic shows "Import a template" / "Write my own questions". The template list shows only the user's level (Board exam: the LET/CSE/Nursing/CPA filter; CSE, Nursing and CPA show "Coming soon"). It works offline.
- [ ] Template detail: every question is ticked. Select all / Clear work. Import with 40 of 60 ticked creates a topic with exactly those 40. Re-opening shows the 40 as "Already in your topic"; ticking 5 more adds 5 to the same topic, never a second topic. Zero ticked disables Import.
- [ ] Locked: imported questions show no Edit/Delete, and the template topic shows no Delete. A direct call to the repository update or delete on a locked row throws and changes nothing (a test). The user's own questions in that topic can be added, edited and deleted.
- [ ] New exam on a template topic: the stepper runs 15–50, default 20; 14 and 51 can't be chosen; under 15 available makes the exam all of them. The questions are random.
- [ ] Board topic (LET): no free switch and no "Free" anywhere. Create shows the price at 0.25 per item, asks Yes/No, and charges once. Its retakes are charged too.
- [ ] An own topic (no `template_id`) behaves exactly as today.
- [ ] Restoring a backup made before migration 007 succeeds.
- [ ] Content: every item passed the lint and the second-model check, and its template's 10% sample passed Ed's review. The disclaimer shows on the template list and the board topics.

### Phase C tasks
| # | Owner | Task | Done when |
| :- | :- | :- | :- |
| T-C0 | Ed | OK D-C1 (migration 007); decide D-C2, D-C4, D-C5 and open decision C-OD1 | Recorded here |
| T-C1 | database-architect | Migration 007 (2 columns), records, lock enforcement in repositories (D-C11), `eraseStudyDataForLevelReset`, v6 backup restore | Repository tests on `better-sqlite3`: locked update/delete throws; reset erase keeps profile, notices, settings, cloud and backup tables; v6 restore |
| T-C1b ∥ | database-architect + backend-laravel | reviewer-api: nullable `users.education_level` plus the `education_level_change` ledger type; `GET /me` returns the level and price; `POST /me/education-level` (Form Request, enum, Idempotency-Key) → Service charges 50 points atomically through the existing points service; `PATCH /me` ignores or rejects the level; tests under D-C3 | Tests green; prod deploy only when Ed says |
| T-C4b | legal-compliance | Privacy, Play and Apple entries for the education level | Done 18 Dec (drafts file); Terms must state the reset is final once confirmed (one modal) |
| T-C2 ∥ | ui-ux-designer | Required onboarding level step, the Add topic chooser, the template list with board filter, the checklist detail, the level-change modal, the 15–50 stepper, Ready-made tags (existing components, modals only) | A UI section here |
| T-C3 ∥ | copywriter (authoring lead) + qa-tester (verification) + Ed | The D-C6 pipeline for the D-C7 set; all Phase C strings, the reset modal and the disclaimer | Every item has passed the lint and the check; Ed's sign-off per template recorded here |
| T-C4 ∥ | legal-compliance | Originality and no-recalled-items statement, kid-safety review, disclaimer, whether the store text may say "LET practice" | Sign-off note here |
| T-C5 | mobile-react-native | `levelSubjects.ts`, level synced with `/me`, required onboarding step, profile row and modal, `changeEducationLevel` plus the resumable reset, Add topic chooser, list, checklist, `importTemplateItems` | Tests: import only ticked, top-up instead of duplicate, reset order (charge → flag → erase → clear), resume |
| T-C6 | mobile-react-native | 15–50 stepper, random pick, reprice `min(saved, now)`, locked-row UI | Tests: existing exam and charge tests stay green |
| T-C7 | qa-tester → code-reviewer → test-runner | Plan, device script (reset happy path, kill mid-erase, import top-up, locked actions, backup restore), review, the four commands | All Phase C criteria pass |

---

## Decisions that need Ed

**Ed 18 Dec: NO Bible verses.** Users have different religions, so the daily card shows motivational and inspirational quotes only. Removed: verses, the WEB/ADB translations and licences, the Show (Verses/Quotes/Both) and translation settings. Daily inspiration keeps only on/off: **one quote per day** (Ed 18 Dec), shown on the first open of the Manila day, the same quote all day; no "how often" setting. **Random** (Ed 18 Dec "and its randomly"): each day picks at random from the quotes not yet shown; when all have been shown a new shuffled round starts. Wherever older text below speaks of verses, read quotes.


**Ed 18 Dec: "Other" level takes free text.** When the user picks Other, they type what they're studying for (1–60 chars). Stored as nullable `users.education_level_other`, sent as `other_text` in `POST /me/education-level` and returned by `GET /me`. Editing the text while staying on Other is free and resets nothing. Changing away from Other clears it. Onboarding and the level modal show a text field under Other. Templates for Other: none at launch; the Templates list shows an empty state that suggests 'Write my own questions'.


**Ed 18 Dec: "everything is good … build it now".** Taken as: D-C1 (migration 007, 2 columns) OK; D-C4 levels OK; D-C5 board templates free; D-C2 launch set OK (content still gated by his spot review). C-OD1 stays open; until Ed says otherwise, every level change costs 50 points, as he said. Branches: app `feature/reviewer-extras` (from main), api `feature/education-level` (from production). No commits, pushes, deploys or OTAs without Ed.

1. **D-C1**: OK migration 007, which is now **2 nullable columns** (`topics.template_id`, `topic_questions.template_item_id`). It is better than before (no `difficulty`, no `exams.pick_rule`), but it still breaks the column-for-column mirror of `topics` and `topic_questions` with gradely-app.
2. **D-C2 / D-C7**: the 780-item launch set (13 templates) and about 3 hours of his spot review; confirm the subject list.
3. **D-C4**: the five levels, including "Board exam / Licensure".
4. **D-C5**: closed, no free practice (Ed 18 Dec).
5. **C-OD1 (open, legal's question).** A student moving up a grade (for example Grade 10 → Senior High, or High School → College) pays 50 points and loses their data. **Option: the first level change each school year is free** (school year June 1 – May 31, Manila, server clock; the server checks for an `education_level_change` in the current school year). Recommended: **yes**, because it removes the main fairness complaint for 11+ users at low revenue cost. It is a server rule in T-C1b plus one modal line ("Free this school year"). Ed's call.

Decided 18 Dec (recorded, not open):
- D-C3: the level is on the server, templates are not;
- no difficulty;
- Add topic entry point;
- checklist import;
- locked template content;
- one simple modal for the level change;
- the dedicated reset erase;
- the white inspiration card with the app logo.

Everything in Phases A and B is a default (D-A1–D-A10, D-B1–D-B7) that Ed can overturn by naming it.

## Progress log
- [tech-lead] spec written (17 Dec 2026). Found: the 100-item exam cap already exists in the app (`MAX_EXAM_ITEMS`) and the API (`max:100`, tested). Topic templates added as Phase C at the coordinator's request.
- [tech-lead] Ed's 17 Dec answers folded in: 100 = own-topic exams (no work), 15–50 plus mix = template exams, copy-on-use with own additions, gradely-app's level and subject taxonomy, AI-assisted original content with verification, free LET practice first.
- [legal-compliance] T-C4b done (18 Dec): drafts in `reviewer-terms-no-refund-and-level-reset-drafts.md` (no-refund clause, level-reset Terms + confirm line, education-level privacy/Play/Apple entries). Flags for T-C5: the reset must not reuse the full hand-over erase; spec conflicts on PATCH /me and required vs Skip (lines 431/444, 434/456/532).
- [mobile-react-native] mock preview (hub + 13 screens) done
- [tech-lead] Ed's 18 Dec decisions folded in: no difficulty; migration 007 down to 2 columns; Add topic → template chooser with a ticked checklist; locked template content enforced in repositories; one simple level-change modal; dedicated `eraseStudyDataForLevelReset`; white inspiration card with the app logo; PATCH /me does not take the level; onboarding level step required; C-OD1 (free first change per school year) open.
- [backend-laravel] T-C1b done (reviewer-api `feature/education-level`, uncommitted): `users.education_level`, ledger type `education_level_change` (type column widened to 30), `users.education_level_other` (Ed: free text for "other", 1–60, edit free), `GET /me` level + other text + `level_change_points`, `POST /me/education-level` (Idempotency-Key header; outcome first_set | changed | unchanged), PATCH /me ignores the level; Reviewer Admin label "Education level change" (gradely-reviewer-admin, uncommitted, needs an APK).
- [database-architect] T-C1 done (18 Dec): migration 007, lock enforcement, `importTemplateItems`, `eraseStudyDataForLevelReset`, v6 restore; tests on better-sqlite3.
- [mobile-react-native] T-A4, T-A5 (placeholder content), T-A6 done (18 Dec 2026): preferences file + Settings groups, inspiration host/rules/script, confirm modal, checking moment, pass confetti, Android vibrate. Uncommitted on feature/reviewer-extras.
- [copywriter] T-A2 done (18 Dec 2026): Phase A strings edited in place (copy table above), 122 verse references and 100 quotes written. `node scripts/build-inspiration.mjs --web <eng-web_vpl.txt>` still to run (the file is not on this machine); typecheck and test not run (no shell in this session).
- [mobile-react-native] T-C5 partial (data layer, templates list/preview/checklist/import, topic chooser, level setting + reset, onboarding level step, launch resume); T-C6 and locked-question UI not built
- [mobile-react-native] kill-window closed (mark written before charge, resumed at launch with same key); locked UI, T-C6, remaining tests, mock endpoint still open
- [mobile-react-native] locked-question/topic UI (chip, read-only editor with Move, no Rename/Delete on template topics), level-reset No-after-offline fix (declined mark, GET /me first on resume) and missing tests (free-level onboarding, deleteStudyProgressFiles, cancelHeldExamReminders) done (18 Dec); typecheck/test failures left are in T-C6 exam files

- 18 Dec (main): Ed moved the Daily inspiration switch into Settings › Notifications (row after All notifications); the separate Daily inspiration section is gone.
- [legal-compliance] T-C4b live-site text done (18 Dec): `gradely-landing/lib/reviewerLegalContent.ts` updated (privacy, terms, delete-account; dates 18/12/2026; not deployed, not committed). Store-form notes in `reviewer-store-privacy-forms-education-level.md`. Publish only with or after the API deploy and the Phase C app release.
- 18 Dec (main): Ed: no Exam feel settings — confirm, checking moment, confetti, Next vibration and 75% pass mark are always on. Section removed from Settings; prefs/dialog cleanup queued after T-C6.
- [mobile-react-native] T-C6 done (18 Dec): template exam 15–50 at random (stepper, injectable random), free board path (`makeFreeExam`/`makeFreeRetake`, 0 units, never charging, no confirm modal, "Free" on retakes), reprice min(saved, now) for template topics (own topics unchanged), mock POST /me/education-level + GET /me level fields; tests added; typecheck, lint, test, check:ui green
- [mobile-react-native] Exam feel cleanup done (18 Dec): ExamFeelPrefs, saveExamFeelChoice, ExamExtrasSection, PassingMarkDialog, ChoiceDialog, preferenceWords, mock Exam feel section removed; confirm modal, 3 s checking, confetti (reduced motion kept), Android Next vibration and 75% mark (PASSING_PERCENT) always on; old `exam` keys ignored on read and dropped on write; typecheck, lint, test, check:ui green
- 18 Dec (main): Ed: Vibration on Next IS a setting — switch in Settings › Notifications (Android only until haptics), default on, stored as preferences exam.isNextVibrationOn (old files keep their value).
- [backend-laravel] T-C1b review fixes done (18 Dec): optional `expected_level` on POST /me/education-level → 409 `level_changed_elsewhere` (replay wins), schema test lists `education_level_other`
- [mobile-react-native] Review fixes done (18 Dec): level-reset mark owned by account and cleared on sign-out, cleared only on definite refusals, resume asks /me and never re-sends, erasedAt, expected_level guard (api + mock + 409 handling), modal balance line + no-undo line, offline-disabled level row, in-flight guard, hero text scale 2, eyebrow hidden from screen readers; typecheck, lint, test, check:ui green
- 18 Dec (main): Ed: C-OD1 CLOSED — every level change costs 50 points, no free yearly change.
- 18 Dec (main): Ed: a paid level change must always finish its erase (old-level templates must be cleared), even after a session-expired sign-out — current behaviour kept.
- [mobile-react-native] Phase C simulator-QA fixes done (18 Dec): level modal shows the shortfall with Buy/Earn points in place of Yes (LevelShortSheet removed), out-of-range template count prices at the clamped count (never Free), template counts verified one source (60 each), dark status bar on the daily card, 44 pt Select all/Clear, sheets expose their content to screen readers while open, serverNow() whole ms; typecheck, lint, test, check:ui green
- [mobile-react-native] D-C5 no free practice done (18 Dec): free board path removed (isFreePractice, FreeBadge, free switch, freeExamActions, beginFree, insertFreeAttempt, readyMadeCount, "Free" price text and the 0-unit skip in retryPendingCharges); template exams of every level use the paid path; typecheck, lint, test, check:ui green
- 18 Dec (main): Ed: NO free correction of a wrong level by email — every change costs 50 points; users are told before confirming (onboarding note + confirm modal summary). Lawyer item: confirm this fits the RA 10173 right to correct.
- 18 Dec (main): Ed spot-checked the 113-item sample (35 flagged + 78 random): "all good". Template content approved for release.
- [mobile-react-native] T-B3, T-B4 (core + UI) done on branch feature/reviewer-music (18 Dec 2026): expo-audio/expo-haptics, Next tick + haptics, music core, Settings › Music, player Sheet, header button, 3 built-in tracks; account deletion erases Documents/music. Open: expo-doctor wants expo-asset as a direct dep (standing rule says no); device QA not done.
- [copywriter] T-B2 music strings finalized in code and `reviewer-music-copy.md` (18 Dec 2026): duplicate link, Sheet problem notes, turn-on button, close labels; remove dialog keeps "Cancel"; table now covers every music string.
- [mobile-react-native] Phase B music review fixes 1-7 + checks a/b/c done (18 Dec 2026): audio mode follows real want-to-play (set before play), player-creation guard, size-read cleanup, seekTo catch, stable memoised rows with sizes in useMusicScreen, CDN hosts refused, lastTrackId removed (spec type updated too), load-timeout no longer cancelled by a stale isLoaded; typecheck, lint, test, check:ui green. Open: FOREGROUND_SERVICE in merged manifest comes from androidx.work via the ads SDK, not music (Ed to decide on blocking).
- [frontend-react] Phase B music privacy lines (reviewer-music-tracks.md items 1-4) done (18 Dec 2026): `gradely-landing/lib/reviewerLegalContent.ts`: music in "On your phone only", music-link item in "The app also connects to these", hand-over clause, music in the privacy and delete-account erase lists; dates stay 18/12/2026. Not committed, not deployed; publish with the Phase B app release.
- [copywriter] What's new 1.0 card (18 Dec 2026): 4 bullets added (education level and templates with the 50-point reset, Yes/No before points, checking moment with 75% pass and confetti, daily quote), 15 notes in total; both exact-list tests updated. Verified against the code, not the older spec text: the pass mark is fixed at 75% and the Exam feel settings are gone.
