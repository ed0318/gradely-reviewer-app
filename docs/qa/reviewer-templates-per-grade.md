# QA: question templates per grade

Spec: `docs/specs/reviewer-templates-per-grade.md` (T5), including the accepted T1 amendments: the picker shows only where a grade changes the list, it stays in one row, and the grade is in the note, not the eyebrow.

Test files: `T/` = `src/features/templates/__tests__/`, `P/` = `src/features/preferences/__tests__/`. **New** = added in T5.

## Acceptance criteria

| AC | Automated | Device step |
| :- | :- | :- |
| AC1 picker per level | **New** `T/templateGradeScreensQa` (both screens, every level); `T/templateGradeCatalog` | 1, 2 |
| AC2 All = as before | **New** `T/existingSpanSetsByGradeQa` (old sets, order and subjects, not a stored snapshot, because content grows); `T/templateCatalog` | 1 |
| AC3 Grade 5 | **New** `T/existingSpanSetsByGradeQa` (subjects, order, the three 4–6 sets) | After the first Elementary batch: 9 |
| AC4 Grade 11 | **New** `T/existingSpanSetsByGradeQa` | 3 |
| AC5 Grade 12 | `T/templateGradeCatalog`; **New** `T/existingSpanSetsByGradeQa` | 3 |
| AC6 shared, restart, level change | **New** `T/templateGradeScreensQa` (real preferences file); `P/preferenceFiles` | 4, 5 |
| AC7 sets, order, grades on rows | **New** `T/existingSpanSetsByGradeQa`; `T/templateGradeCatalog`, `T/templateGradeComponents` | 3 |
| AC8 import a filtered list | **New** `T/templateGradeImportQa` (real SQLite); `T/useTemplateQuestionPicker` | 6 |
| AC9 old sets and topics | `T/existingTemplatesFrozen` (138 sets, 2,759 questions), `T/legacyTemplateTopics`; **New** `T/existingSpanSetsByGradeQa`, `T/templateGradeImportQa` | 7 |
| AC10 damaged preference | **New** `P/templateGradePreferenceQa`, `T/templateGradeScreensQa`; `T/templateGradeCatalog` | None: the file cannot be edited on a store build |
| AC11 route grade, empty state | **New** `T/templateGradeScreensQa` (browse), `T/templateGradeImportQa` (import); `T/templateBrowseScreens` | 8 |
| AC12 last pick wins | **New** `T/templateGradeScreensQa`, `P/templateGradePreferenceQa`; `P/preferenceFiles` | 4 |
| AC13 offline, no SQLite read | **New** `T/templateGradeSourceGuardQa`; the screen tests fail on any request or database open | 4, 6 |
| AC14 large text, targets, speech | **New** `T/templateGradePickerTouchQa` (one row, 44 tall, labels, selected); `T/templateGradeComponents` | 10, 11 (width, clipping and real speech are device only) |
| AC15 content lint | **New** `T/templateGradeContentLintQa` (passes on the bundled files, refuses 10 kinds of mistake) | None |

## Known bugs

Both are fixed (21 Dec). Each reproduction in `T/templateGradeScreensQa` is now a normal `it`.

- **B1 (minor, FIXED)** `src/features/templates/hooks/useTemplateSubjects.ts:65`. A subjects screen left open under another one keeps its own earlier pick after a newer grade is saved. Example: pick 8 in browse, open an exam reminder on top, reach a topic, pick 10 in import, then go back to browse: it shows 8, and 10 is saved. The board pick (line 41) follows the same pattern.
- **B2 (minor, FIXED)** `src/features/templates/templateCatalog.ts:112`. A College or Board exam subject opened with a `grade` in the link shows "No sets for Grade 8. Other grades have sets for this subject.", which is not true. Only a hand-made link does this. Show all grades still works.

## Device script (iOS and Android)

Use one iPhone and one Android phone, a build with this change, a High School account with one empty topic, and airplane mode where stated. Browse = Settings → Question templates. Import = topic → Import from templates.

| # | Steps | Expected | iOS | Android |
| :- | :- | :- | :- | :- |
| 1 | High School: open Browse for the first time. | GRADE with All, 7 to 12 in one row. All is selected and every subject is listed. | | |
| 2 | Open Browse on an Elementary, a College and a Board exam account. | College: no grade choice. Board exam: only the board choice. Elementary: no grade choice until an Elementary grade batch is in the build. | | |
| 3 | Tap 11, open General Mathematics, go back, tap 12, open it again. | 11: the five core subjects first, then Earth and Life Science, Oral Communication, Personal Development; the Grade 11 set is last. 12: four subjects and no Grade 11 set. Rows end with "Grade 11" or "Grades 11 to 12". | | |
| 4 | Airplane mode on. Tap 7, 9, 8 quickly. Open Import, then close the app fully and open both screens again. | Grade 8 everywhere. All does not flash first. No error. | | |
| 5 | Online: change the level to Elementary (50 points; test account), look at Browse, then change back (another 50 points). | Elementary never shows a High School grade. Back in High School, 8 is still selected. | | |
| 6 | Airplane mode on. Import → 12 → General Mathematics → Select all → Import. Open it again with All. | The button counts only the listed questions. The topic gets exactly those. With All, those sets say "already in this topic" and the Grade 11 set does not. | | |
| 7 | On a phone with topics imported before this update: update the app, open a topic, take an exam from it, and open the same subject in Import. | Questions unchanged, the exam works, the sets show as already in. | | |
| 8 | Open `gradely-reviewer://settings/templates/hs-mathematics?grade=12`, tap Show all grades, then Back (Android: the system Back). Repeat the link with `grade=99`. | First "No sets for Grade 12", then every set. Back leaves the screen once. 99: every set, no note. | | |
| 9 | After an Elementary batch: Elementary account, tap that batch's grade. | Only that grade's subjects. Each has the three "Grades 4 to 6" sets (Grades 4 to 6 only) plus its own set. | | |
| 10 | Largest text size, smallest phone (360 dp Android, iPhone SE). Open Browse, a filtered subject and the import screen. | Seven options in one row, each number readable and easy to tap, none cut or blank after changing the pick. The note and set rows wrap and are not cut. | | |
| 11 | VoiceOver and TalkBack: move through the options, pick Grade 9, open a subject, activate Show all grades. | "Grade 9", its role and selected; then "Showing Grade 9". Set rows read their grades. After Show all grades, focus lands somewhere sensible. | | |
