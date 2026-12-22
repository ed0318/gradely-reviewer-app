# Reviewer: question templates per grade (DepEd K–12 single grades)

Requested by Ed, 21 Dec 2026. App: `gradely-reviewer-app` only. Only JavaScript and bundled JSON change: no native change, no new package, no reviewer-api change, no SQLite migration, no admin change. It can ship by OTA when Ed asks, because nothing touches `package.json` or `eas.json`, so the runtime fingerprint stays the same.

**Ed's decisions (final, 21 Dec 2026)**
1. Use the DepEd K–12 single grades: Elementary Grades 1–6, Junior High Grades 7–10, Senior High Grades 11–12.
2. The grade is a filter on the templates screens (browse and the import picker). It lives in the app only. Education level stays the server field. Switching grade is free.
3. Add 1 new set (about 20 questions) per subject per grade. Existing sets stay. Each existing set is either assigned to the single grade it fits or kept under a span and shown in every grade it covers. An existing template id never changes, because imported topics keep it.
4. Every new question is checked online with a source or a calculation, never guessed. The rules are in `gradely-system/reviewer-content-web-check/RULES.md` and `reviewer-content-web-check-checklist.md`.

**Goal.** A student studying for one grade sees only that grade's subjects and sets, and every grade from 1 to 11 has at least one set made for it. It worked when:
- an Elementary student picks Grade 5 and sees the eight Grade 5 subjects, each with the 4–6 span sets plus a Grade 5 set;
- a High School student picks Grade 11 and sees the five Strengthened SHS core subjects plus the old 11–12 sets;
- the choice is still there after a restart, offline, with nothing sent to the server.

## Curriculum basis (checked online 21 Dec 2026)

### Sources
| # | Source | What it states | Opened |
| :- | :- | :- | :- |
| S1 | DepEd Order No. 010, s. 2024, *Policy Guidelines on the Implementation of the MATATAG Curriculum*, https://www.deped.gov.ph/wp-content/uploads/DO_s2024_010.pdf | p.26: "In Grade 1, there are five learning areas: Language, Reading and Literacy, Mathematics, Good Manners and Right Conduct (GMRC), and Makabansa. In Grade 2 … Filipino, English, Mathematics, GMRC and Makabansa while in Grade 3 … Filipino, English, Mathematics, Science, GMRC and Makabansa." Key Stage 2 (Grades 4 to 6): "Filipino, English, Mathematics, Araling Panlipunan, … (MAPEH), GMRC, Science, and Edukasyong Pantahanan at Pangkabuhayan/Technology & Livelihood Education (EPP/TLE)". p.55 Table 3 (Grades 7 to 10): Filipino, English, Mathematics, Araling Panlipunan, MAPEH, Values Education, Science, TLE. p.16 Table 1: phased schedule, starting SY 2024–2025 with K, 1, 4 and 7. Annex 3 (pp.57–58): grades not yet on MATATAG keep the 2016 names (EsP, EPP/TLE). | Yes. The PDF is a scan, so the pages were rendered to images and read. |
| S2 | DepEd, *FAQs on the Policy Guidelines on the Implementation of the MATATAG Curriculum* (updated 30 Jul 2024), https://deped.gov.ph/wp-content/uploads/FAQs-ON-THE-MATATAG-CURRICULUM.pdf | Q1: "This DO is applicable only from K to Grade 10", with a separate DO for Grades 11 and 12. Q8: "When will the MATATAG Curriculum be fully implemented? In school year (SY) 2026–2027." | Yes (text extracted) |
| S3 | DepEd, *Key Features of the Strengthened Senior High School Program* (4 May 2026), https://www.deped.gov.ph/wp-content/uploads/5_4_2026_SSHS-Key-Features.pdf | Five core subjects: Effective Communication/Mabisang Komunikasyon, Life and Career Skills, General Mathematics, General Science, Pag-aaral ng Kasaysayan at Lipunang Pilipino. "These subjects are fully delivered in Grade 11 and no longer offered in Grade 12." It lists the current (2016) SHS core subjects too, including Oral Communication, Personal Development, General Mathematics and Earth and Life Science. | Yes (text extracted) |
| S4 | tchersden.com summary of DO 017, s. 2026 (secondary source), https://www.tchersden.com/2026/06/deped-order-017-s-2026-strengthened-senior-high-school-curriculum.html | Grade 11 follows the Strengthened SHS curriculum in SY 2026–2027. "Grade 12 learners in non-pilot schools shall continue to follow the 2016 K to 12 SHS Curriculum." Both grades are on it fully in SY 2027–2028. The core subjects are for Grade 11 only. | Yes |
| S5 | DepEd, *Suggested Academic Track scheduling of subjects* (2016 K to 12 SHS), one sheet per strand: ABM `Sample-Scheduling-of-Subjects.pdf`, HUMSS `-1.pdf`, STEM `-2.pdf`, Pre-Baccalaureate Maritime `-3.pdf`, under `https://www.deped.gov.ph/wp-content/uploads/2019/01/`. Linked from DepEd's Academic Track page (`https://www.deped.gov.ph/k-to-12/about/k-to-12-basic-education-curriculum/academic-track/`) | The 15 core subjects are placed per semester. In the Grade 12 core column: Media and Information Literacy (all 4 sheets); Introduction to the Philosophy of the Human Person (ABM, HUMSS); Contemporary Philippine Arts from the Regions (ABM, STEM, Maritime); 21st Century Literature from the Philippines and the World (ABM, STEM); Understanding Culture, Society and Politics (STEM, Maritime); Physical Science (HUMSS); Statistics and Probability (Maritime only); Komunikasyon at Pananaliksik (Maritime only); Physical Education and Health (all, both semesters). Everything else is in Grade 11. Almost all Grade 12 core subjects are in the 1st semester. | Yes, 23 Dec 2026. The live PDFs now return 404, so the Wayback copies of 7 Jul 2025 were opened and read. |
| S6 | DepEd 2016 SHS core curriculum guides (`SHS-Core_<subject>-CG.pdf` under the same folder; listed on LRMDS as "K to 12 Senior High School Core Curriculum – <subject> Curriculum Guide") | The competencies and codes writers cite for C12 (URLs in the C12 table) | The Wayback copies return HTTP 200, and the LRMDS listings were read. The guides' contents were not read; the C12 writer reads them. |

**UNVERIFIED**
- The primary text of DO 017, s. 2026 was not found on deped.gov.ph. The order number and the Grade 12 timeline rest on S4, a blog. S3 is DepEd's own document and confirms the five Grade 11 core subjects and that there are no Grade 12 core subjects.
- Whether Grade 10 moved to MATATAG in SY 2026–2027 or moves in SY 2027–2028:
  - S2 Q8 says MATATAG is fully implemented in SY 2026–2027.
  - A news summary in a search result said Grade 10 follows in SY 2027–2028.
  - The faint cells of the S1 Table 1 scan do not settle it.
  - This does not change the spec: Grade 10's subjects are the same eight under both names (EsP or Values Education).
- Which 2016 SHS core subjects a Grade 12 learner takes: S5 is DepEd's *suggested* sequence, and the real sequence **varies by school and strand**. TVL and GAS sheets were not opened. C12 picks the subjects S5 places in Grade 12 most often, so a learner in any strand finds at least some of their subjects.

### Subjects per grade
The **app name** is the subject name in `levelSubjects.ts`. It is shown on screen and forms the subject key, which is the prefix of every set id. The DepEd name is noted where it differs.

| Grade | Subjects (app name, in DepEd's order) | Count |
| :- | :- | :- |
| 1 | Language · Reading and Literacy · Mathematics · Edukasyon sa Pagpapakatao (DepEd: GMRC) · Makabansa | 5 |
| 2 | Filipino · English · Mathematics · Edukasyon sa Pagpapakatao (GMRC) · Makabansa | 5 |
| 3 | Filipino · English · Mathematics · Science · Edukasyon sa Pagpapakatao (GMRC) · Makabansa | 6 |
| 4, 5, 6 | Filipino · English · Mathematics · Araling Panlipunan · MAPEH · Edukasyon sa Pagpapakatao (GMRC) · Science · Edukasyong Pantahanan at Pangkabuhayan (EPP/TLE) | 8 each |
| 7, 8, 9, 10 | Filipino · English · Mathematics · Araling Panlipunan · MAPEH · Edukasyon sa Pagpapakatao (DepEd: Values Education; EsP in the 2016 curriculum) · Science · Technology and Livelihood Education | 8 each |
| 11 | Effective Communication/Mabisang Komunikasyon · Life and Career Skills · General Mathematics · General Science · Pag-aaral ng Kasaysayan at Lipunang Pilipino. Also shown, from the old 11–12 span: Earth and Life Science · Oral Communication · Personal Development (2016 core subjects, S3) | 5 new + 3 kept |
| 12 | 2016 SHS core subjects that S5 places in Grade 12 (Ed, 23 Dec: non-pilot Grade 12 still follows the 2016 curriculum in SY 2026–2027, S4): Media and Information Literacy · Introduction to the Philosophy of the Human Person · Contemporary Philippine Arts from the Regions · 21st Century Literature · Understanding Culture, Society and Politics · Physical Science. Also shown, from the 11–12 span: General Mathematics · Earth and Life Science · Oral Communication · Personal Development | 6 new + 4 kept |

**Names kept for compatibility.** The 8 elementary and 12 high school names in `LEVEL_SUBJECTS` are copied from gradely-app's `suggestedSubjects` (`gradely-app/src/data/mock.ts`, read only). They stay exactly as written, because they form the subject keys, and so the prefix of all 60 existing school set ids. They are:
- Filipino
- English
- Mathematics
- Science
- Araling Panlipunan
- Edukasyon sa Pagpapakatao
- MAPEH
- Edukasyong Pantahanan at Pangkabuhayan
- Technology and Livelihood Education
- General Mathematics
- Earth and Life Science
- Oral Communication
- Personal Development

MATATAG's GMRC (Grades 1–6) and Values Education (Grades 7–10) are filed under **Edukasyon sa Pagpapakatao**. Then the existing `*-edukasyon-sa-pagpapakatao-*` sets and the new ones sit in one subject, and the name matches a teacher's gradebook in gradely-app. Showing "GMRC" or "Values Education" instead is Open question 3.

**New names.** These are added after the gradely-app names; gradely-app itself is not changed:
- `elementary`: Language, Reading and Literacy, Makabansa.
- `high_school`: Effective Communication/Mabisang Komunikasyon, Life and Career Skills, General Science, Pag-aaral ng Kasaysayan at Lipunang Pilipino.
- `high_school`, C12 (appended after those, in this order): Media and Information Literacy, Introduction to the Philosophy of the Human Person, Contemporary Philippine Arts from the Regions, 21st Century Literature, Understanding Culture, Society and Politics, Physical Science.
  - "21st Century Literature" is short for DepEd's "21st Century Literature from the Philippines and the World". The full name's id, `hs-21st-century-literature-from-the-philippines-and-the-world-g12`, is 65 characters, over the 59 cap. The set title carries the full name.

Update the comment on `LEVEL_SUBJECTS` to say "gradely-app's names first, then the Reviewer-only MATATAG, Strengthened SHS and 2016 SHS Grade 12 names".

## Scope
**In**
- `Template.grades` changes from a text span to a numeric range. All 60 existing school sets are migrated as spans: no content change and no id change.
- A grade map `GRADE_SUBJECTS` (the table above) in a new `src/features/templates/gradeSubjects.ts`.
- A grade picker on both subjects screens: `/settings/templates` (browse) and `/topic/[id]/templates` (import). The subject screens show only the sets of the chosen grade.
- The chosen grade is remembered per level in the on-device preferences file. It is shared by browse and import, as the board pick is.
- The content lint and tests for the new field, the id scheme and the grade-subject rule.
- 77 new sets, 1,540 questions, written and web-checked in 11 batches by the main session.

**Out**
- Any server field, API, admin or SQLite change. The grade is not an account field.
- Grade 12 sets beyond C12's six (Physical Education and Health, Statistics and Probability, Komunikasyon at Pananaliksik, Pagsulat sa Filipino sa Piling Larangan, strand electives). Reasons: PE and Health is mostly performance tasks, and MAPEH already has a PE and Health set plus four grade sets. S5 puts the next two in Grade 11 in three of four strands. Pagsulat is an applied subject, not core.
- Narrowing existing span sets to a single grade. All 60 stay spans in this pass. A later, optional pass can narrow a set once its content is checked against that grade's MATATAG curriculum guide. Narrowing changes only `grades`, never the id.
- New College or Board exam content, a grade on the account, a grade on onboarding, landing and store text.
- Renaming EsP to GMRC or Values Education on screen (Open question 3).

## Data shape

### `src/features/templates/templateTypes.ts`
```ts
/** A DepEd K–12 grade. Elementary 1–6, High School 7–12 (Junior High 7–10, Senior High 11–12). */
export type SchoolGrade = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

/** The grades a set is for: one grade (from === to) or a span shown in every grade it covers. */
export type GradeRange = { from: SchoolGrade; to: SchoolGrade };

// In Template, replacing `grades: string | null`:
/** Elementary and High School: required, within the level's grades. College and Board exam: null. */
grades: GradeRange | null;
```
- `order` changes meaning from "1-based place" to "sort key within the subject". The existing sets keep 1–3. A new grade set takes `order = grade × 10 + n`, with `n = 1` for the first set of that grade. Grade 5's set is 51 and Grade 11's is 111. This number does not depend on any other batch, so a batch never renumbers another.
- JSON: `"grades": { "from": 4, "to": 6 }` for a span, `"grades": { "from": 5, "to": 5 }` for a single grade, and `"grades": null` for college and board exam.

### Migration of the existing content (mechanical, one script run)
| Existing text | New value | Sets |
| :- | :- | :- |
| "Grades 4 to 6" | `{ from: 4, to: 6 }` | 24 elementary |
| "Grades 7 to 10" | `{ from: 7, to: 10 }` | 24 high school (English, Filipino, Mathematics, Science, Araling Panlipunan, EsP, MAPEH, TLE: 3 each) |
| "Grades 11 to 12" | `{ from: 11, to: 12 }` | 12 high school (Earth and Life Science, General Mathematics, Oral Communication, Personal Development: 3 each) |
| null (college, board exam) | null | unchanged |

- No item text, id, title or order changes.
- `scripts/template-topic-map.json` keeps its strings, because it is the frozen record of the 18 Dec refile. `templateRefile.test.ts` and `refile-legacy-templates.mjs` convert the string to a range through a new pure `parseGradeSpan(text: string | null): GradeRange | null` before comparing. The conversion lives in `scripts/templateSubjectKeys.mjs` (it is shared already) and is mirrored by `gradeRanges.ts` in the app, with one test holding the two to the same answers.

### `src/features/templates/gradeSubjects.ts` (new)
```ts
export const LEVEL_GRADES: Record<SchoolLevel, readonly SchoolGrade[]> = { elementary: [1, 2, 3, 4, 5, 6], high_school: [7, 8, 9, 10, 11, 12], college: [] };
/** The subjects of each grade, in DepEd's order (S1, S3). Every name is in LEVEL_SUBJECTS for the grade's level. Read by the lint by its shape: one `  <grade>: [...],` line per grade. */
export const GRADE_SUBJECTS: Record<SchoolGrade, readonly string[]> = { 1: [...], ..., 12: [] };
```
- Grade 12 lists no subjects of its own. Its screen shows the 11–12 span sets because the filter matches on the range, and the subject list in a chosen grade is the union of `GRADE_SUBJECTS[grade]` and the subjects of any span set that covers that grade, in `GRADE_SUBJECTS` order first, then `LEVEL_SUBJECTS` order.
- `src/features/templates/gradeRanges.ts` (new, pure):
  - `isGradeInRange(grade: SchoolGrade, range: GradeRange | null): boolean`
  - `parseGradeSpan(text: string | null): GradeRange | null`
  - `isSchoolGrade(value: unknown): value is SchoolGrade`

### Catalogue (`templateCatalog.ts`), signatures
- `listSubjectsWithTemplates(level: TemplateLevel, board: BoardExam | null, grade: SchoolGrade | null): TemplateSubject[]`
  - `grade` null means all grades: today's behaviour and order.
  - With a grade, it counts only the sets whose range covers that grade, leaves out a subject with none, and orders the subjects as above.
  - It ignores the grade for College and Board exam.
- `listGradesWithTemplates(level: SchoolLevel): SchoolGrade[]` returns the level's grades that have at least one set, ascending. The picker offers only these, so a grade whose batch is not written yet never shows an empty list.
- `findSubjectTemplates(subjectKey: string, grade: SchoolGrade | null)` returns the same subject and its sets filtered by grade, sorted by `order`. It returns null for an unknown key. Known key with no set in that grade → `{ subject, templates: [] }`.
- `findTemplate(templateId)` is unchanged. Topics imported from any set, legacy ids included, keep working.

### Preference (on the phone only)
`src/features/preferences/preferenceTypes.ts`, `Preferences` gains:
```ts
/**
 * The grade the templates screens show, per school level: null = all grades (the default). On the phone only: it picks which
 * bundled sets are shown; nothing is charged, erased or sent. Not in backups; the hand-over erase removes it with the file.
 */
templateGrades: { elementary: SchoolGrade | null; high_school: SchoolGrade | null };
```
- `version` stays 1. Parsing an older file gives `{ elementary: null, high_school: null }`.
- `cleanTemplateGrades` keeps a value only if it is a grade of that level. Otherwise it is null.
- Action: `saveTemplateGrade(level: 'elementary' | 'high_school', grade: SchoolGrade | null): Promise<void>`, copied from `saveTemplateBoard`.

## UI flow (the details are for ui-ux-designer, T1)
- **Where.** On both subjects screens, Elementary and High School only, under the screen's line: an eyebrow-style label "GRADE" over a choice of **All** plus the grades from `listGradesWithTemplates`.
  - Copy `TemplateBoardPicker`: a new `TemplateGradePicker` component using `Segmented` with `wrapAtLargeText`.
  - Elementary has up to 7 options (All, 1–6). High School has up to 7 (All, 7–12).
  - College, Board exam, no level and `other` show no grade picker.
- **Default.** All grades until the person picks. Existing users therefore see exactly what they see today.
- **Pick.** The list changes at once and the choice is saved in the background. A failed save is logged with `console.warn` and the pick holds for this visit, as the board pick does. Free, offline, with no confirmation.
- **Remembered.** Per level, on the phone. Browse and import share it. A level change in Settings shows the other level's saved grade, or All. Coming back to a screen in the stack shows the current level and grade, as AC5 of the browse spec requires.
- **Subject screens** (`/settings/templates/[subjectKey]` and `/topic/[id]/templates/[subjectKey]`) get the grade as an optional route param, `grade` ('1'..'12').
  - A missing or invalid value means all grades.
  - The header eyebrow adds the grade (for example "GRADE 5"; T2 writes the words).
  - Only that grade's sets are listed.
  - In the import picker, Select all, the set boxes and the Import count act on the listed sets only.
- **Set rows** show the set's grades on the count line ("20 questions · Grade 5", "20 questions · Grades 4 to 6") in both modes. The text comes from `describeGrades(range)`.
- **Empty and edge states.**
  1. A saved grade that no longer has sets, for example after a content update, is treated as All on screen. The file is not rewritten, so the grade returns if sets come back.
  2. A subject screen opened with a grade where that subject has no sets, which only happens through an old deep link or a grade changed in between: an empty state with words from T2 and an action "Show all grades" that drops the param.
  3. A grade with sets but none of them for a subject: that subject is not listed, as today.
  4. The loading state is unchanged: the Board exam spinner while preferences load now also covers Elementary and High School, so "All" never flashes before the saved grade.

## Acceptance criteria
- [ ] **AC1** Given Elementary or High School, both subjects screens show the GRADE picker with All plus only the grades that have sets. Given College, Board exam, `other` or no level, no grade picker shows.
- [ ] **AC2** Given no saved grade, All is selected, and the subject list and counts equal today's for every level (snapshot of `listSubjectsWithTemplates(level, board, null)` before and after the change).
- [ ] **AC3** Given Elementary and Grade 5 picked, the list shows only Grade 5's subjects (`GRADE_SUBJECTS[5]`, in that order). Each count includes the three 4–6 span sets plus the Grade 5 set once batch C7 is in.
- [ ] **AC4** Given High School and Grade 11 picked, the list shows the five Strengthened SHS core subjects first, then Earth and Life Science, Oral Communication and Personal Development (span 11–12). General Mathematics counts its three span sets plus `hs-general-mathematics-g11`.
- [ ] **AC5** (amended 23 Dec for C12) Given Grade 12 picked, the six C12 subjects show first, in `GRADE_SUBJECTS[12]` order, each with 1 set / 20 questions. They are followed by General Mathematics, Earth and Life Science, Oral Communication and Personal Development (span 11–12, `LEVEL_SUBJECTS` order), each with its 3 span sets. General Mathematics does not count `hs-general-mathematics-g11`. Before C12 is appended, only the four span subjects show.
- [ ] **AC6** Given a grade picked in browse, the import subjects screen opens with the same grade, and the reverse. Given the app restarted offline, the grade is still selected. Given the level changed from Elementary to High School, the High School grade (or All) shows, never an Elementary grade.
- [ ] **AC7** Given a grade picked and a subject opened, the set list shows only sets whose range covers that grade, sorted by `order` (spans first, then the grade's own set). Each set row shows its grades.
- [ ] **AC8** Given the import picker filtered to Grade 7, tapping Select all ticks only the listed sets' questions that are not yet in the topic, and the Import count matches. Importing works as before (no duplicates, "already in" counts).
- [ ] **AC9** Given a topic imported from an existing set (span, or a legacy id from 18 Dec), the topic, its questions and their `template_item_id` work exactly as before. No existing set id, item id, title or item text changes (a test compares all 2,759 existing item ids and texts before and after the migration).
- [ ] **AC10** Given a preferences file with a bad `templateGrades` value (a string, 0, 13, or a high school grade under `elementary`), the app reads that level as All and does not crash.
- [ ] **AC11** Given a subject screen route with `grade=99` or no `grade`, all sets show. Given a valid grade where the subject has no sets, the empty state with "Show all grades" shows, and tapping it lists all sets.
- [ ] **AC12** Double-tapping a grade does not save twice out of order: the last pick wins, because saves run through the preferences queue.
- [ ] **AC13** Airplane mode: everything above works. No network call and no new SQLite read (source guard test).
- [ ] **AC14** Largest text size: the grade options wrap, every touch target is at least 44 pt, and the spoken label of an option is "Grade 5" or "All grades", with its selected state.
- [ ] **AC15** The content lint passes on all four files, with the new rules below, after every content batch.

## Lint and test changes

### `scripts/lint-template-content.mjs`
- **`grades` shape.** Elementary and High School sets need an object `{ from, to }` with integers, `from <= to`, both within the level's grades (1–6 or 7–12). College and board exam need `null`.
- **No span across Junior and Senior High.** A high school range is either within 7–10 or within 11–12.
- **Subject in grade.** For each grade in a set's range, the subject is in `GRADE_SUBJECTS[grade]`, except for spans that already exist. The 11–12 span subjects are not in `GRADE_SUBJECTS[11]` and `[12]` for Earth and Life Science, Oral Communication and Personal Development, so the lint carries a frozen allow-list `LEGACY_SPAN_SUBJECTS = { '11-12': ['Earth and Life Science', 'Oral Communication', 'Personal Development', 'General Mathematics'] }`. The lint reads `gradeSubjects.ts` by its shape, through `templateSubjectKeys.mjs`, so it cannot drift.
- **Grade set ids.** An id that ends in `-g<N>` or `-g<N>-<n>` must be single-grade with `from === to === N` and must equal `<subjectKey>-g<N>` (or `-g<N>-<n>`, with n from 2). An existing set id must not end in that pattern (none does today).
- **`order` of a grade set** equals `N × 10 + n` (n = 1 for `-g<N>`).
- **Item count target.** New sets hold 20 questions: a warning, not an error, if a `-g` set has fewer than 18 or more than 22. The 15–30 error range stays.
- The 59-character id cap, the legacy id ban, duplicate question and duplicate content checks are unchanged. The longest new id is 52 characters (`hs-effective-communication-mabisang-komunikasyon-g11`).

### Tests (Vitest)
- **`gradeRanges.test.ts`** (new): `isGradeInRange` at the edges (4 in 4–6, 7 not in 4–6, single grade), `parseGradeSpan` for all three existing strings and null, and `isSchoolGrade` rejects 0, 13, 5.5 and '5'.
- **`gradeSubjects.test.ts`** (new):
  - every name is in `LEVEL_SUBJECTS` of the grade's level;
  - the grade counts are 5, 5, 6, 8, 8, 8, 8, 8, 8, 8, 5, 0. After C12 the last count is 6;
  - Grades 1–3 have no Araling Panlipunan, MAPEH or EPP, Grades 1–2 have no Science, and Grade 1 has no Filipino or English (S1);
  - every gradely-app name is still in `LEVEL_SUBJECTS`, from a literal copy of `suggestedSubjects`.
- **`templateCatalog.test.ts`:**
  - `listSubjectsWithTemplates(..., null)` equals the pre-change snapshot;
  - per-grade filtering for Grades 5, 11 and 12;
  - `listGradesWithTemplates`;
  - `findSubjectTemplates` with a grade, both empty and filled;
  - every school set has a valid range, and every College or Board set has null.
- **`templateRefile.test.ts`:** compare `grades` through `parseGradeSpan`.
- **`templateSubjectKeysScript.test.ts`:** the script's `parseGradeSpan` and `GRADE_SUBJECTS` reader agree with the app modules.
- **`existingTemplatesFrozen.test.ts`** (new): a committed list of the 2,759 existing item ids, with a hash of each item's content, generated once before the migration. The content must still hold every one unchanged (AC9).
- **Preferences:** `preferenceParsing(Qa).test.ts` cover the default, the AC10 cases and the round trip. `saveTemplateGrade` writes one level and leaves the other untouched.
- **`useTemplateSubjects.test.ts`:** the grade from preferences, a pick shown at once, a failed save logged, and a level change switching to the other level's grade.
- **`useTemplateBrowse.test.ts` and `useTemplateQuestionPicker.test.ts`:** grade filtering, and Select all limited to the listed sets (AC8).
- **`templateBrowseScreens*.test.ts` and `templatePickerComponents.test.ts`:**
  - the picker shows only for the school levels, and its options come from `listGradesWithTemplates`;
  - a subject row pushes `grade` in the params;
  - the AC11 empty state and its action;
  - the set row grade text.
- **Source guard:** the new files import nothing from `@/db` or `@/api`.
- **Gate:** `npm run typecheck`, `npm run lint`, `npm test`, `npm run check:ui`, `node scripts/lint-template-content.mjs`.

## Content batches (main session: authoring and web check)
**Rules for every batch**
- 20 questions per set.
- `competency` cites the grade's MATATAG curriculum guide competency. For Grade 11, it cites the Strengthened SHS curriculum guide.
- Language:
  - Filipino, Araling Panlipunan, Edukasyon sa Pagpapakatao, Makabansa and Pag-aaral ng Kasaysayan at Lipunang Pilipino are in Filipino, following S1 p.55 Table 4.
  - Effective Communication/Mabisang Komunikasyon has items 0001–0010 in English and 0011–0020 in Filipino.
  - Grade 1 Language and Reading and Literacy follow Open question 4.
  - The rest are in English.
- Each item is web-checked under `reviewer-content-web-check/RULES.md`: an opened source or a calculation, else UNCONFIRMED and not shipped. At most 3 agents at once, with at most 4 sets (80 questions) each.
- After each batch, run the content lint, then the test-runner, then tick the batch here.
- An UNCONFIRMED item is replaced and checked again before the box is ticked.

**Where the work lives.** The questions and results go in `gradely-system/reviewer-content-web-check/grades/questions/<batch>.txt` and `grades/results/<batch>.md`, the same formats as today, with `check-results.py` pointed at `grades/`. No new `.md` files go in the gradely-system root.

**Batch order.** Ed's 11+ age rule makes the oldest grades the most used, so the order is Grade 11 first, then Junior High, then Elementary from Grade 6 down. Grades 1–3 come last, so they can be dropped before they are written (Open question 1).

| Batch | Grade | Sets | Questions | Set ids | Written | Web-checked |
| :- | :- | :- | :- | :- | :- | :- |
| C1 | 11 | 5 | 100 | `hs-effective-communication-mabisang-komunikasyon-g11`, `hs-life-and-career-skills-g11`, `hs-general-mathematics-g11`, `hs-general-science-g11`, `hs-pag-aaral-ng-kasaysayan-at-lipunang-pilipino-g11` | [x] | [x] |
| C2 | 7 | 8 | 160 | `hs-filipino-g7`, `hs-english-g7`, `hs-mathematics-g7`, `hs-araling-panlipunan-g7`, `hs-mapeh-g7`, `hs-edukasyon-sa-pagpapakatao-g7`, `hs-science-g7`, `hs-technology-and-livelihood-education-g7` | [x] | [x] |
| C3 | 8 | 8 | 160 | same eight subjects, `-g8` | [ ] | [ ] |
| C4 | 9 | 8 | 160 | same eight subjects, `-g9` | [ ] | [ ] |
| C5 | 10 | 8 | 160 | same eight subjects, `-g10` | [ ] | [ ] |
| C6 | 6 | 8 | 160 | `el-filipino-g6`, `el-english-g6`, `el-mathematics-g6`, `el-araling-panlipunan-g6`, `el-mapeh-g6`, `el-edukasyon-sa-pagpapakatao-g6`, `el-science-g6`, `el-edukasyong-pantahanan-at-pangkabuhayan-g6` | [ ] | [ ] |
| C7 | 5 | 8 | 160 | same eight subjects, `-g5` | [ ] | [ ] |
| C8 | 4 | 8 | 160 | same eight subjects, `-g4` | [ ] | [ ] |
| C9 | 3 | 6 | 120 | `el-filipino-g3`, `el-english-g3`, `el-mathematics-g3`, `el-science-g3`, `el-edukasyon-sa-pagpapakatao-g3`, `el-makabansa-g3` | [ ] | [ ] |
| C10 | 2 | 5 | 100 | `el-filipino-g2`, `el-english-g2`, `el-mathematics-g2`, `el-edukasyon-sa-pagpapakatao-g2`, `el-makabansa-g2` | [ ] | [ ] |
| C11 | 1 | 5 | 100 | `el-language-g1`, `el-reading-and-literacy-g1`, `el-mathematics-g1`, `el-edukasyon-sa-pagpapakatao-g1`, `el-makabansa-g1` | [ ] | [ ] |
| C12 | 12 | 6 | 120 | `hs-media-and-information-literacy-g12`, `hs-introduction-to-the-philosophy-of-the-human-person-g12`, `hs-contemporary-philippine-arts-from-the-regions-g12`, `hs-21st-century-literature-g12`, `hs-understanding-culture-society-and-politics-g12`, `hs-physical-science-g12` | [x] | [x] |
| **Total** | | **83** | **1,660** | Elementary 40 sets / 800 questions; Junior High 32 / 640; Senior High 11 / 220 | | |

### Batch C12: Grade 12 (2016 SHS core), added 23 Dec 2026
**Why these six.** S5 places them in Grade 12's core column in at least one of the four strand sheets. Media and Information Literacy is in all four. None of them has a set yet. The 11–12 span sets already cover General Mathematics, Earth and Life Science, Oral Communication and Personal Development. The other subjects are listed under Scope Out with the reason.

| Set id (`order` 121) | Subject (app name) | `LEVEL_SUBJECTS` / `GRADE_SUBJECTS` | Language | Curriculum guide for writers (S6) |
| :- | :- | :- | :- | :- |
| `hs-media-and-information-literacy-g12` (37 chars) | Media and Information Literacy | New in both | English | https://web.archive.org/web/2025/http://www.deped.gov.ph/wp-content/uploads/2019/01/SHS-Core_Media-and-Information-Literacy-CG.pdf (LRMDS 14514) |
| `hs-introduction-to-the-philosophy-of-the-human-person-g12` (57) | Introduction to the Philosophy of the Human Person | New in both | English. DepEd also names it Pambungad sa Pilosopiya ng Tao; the title may add that name. | https://web.archive.org/web/2025/http://www.deped.gov.ph/wp-content/uploads/2019/01/SHS-Core_Introduction-to-the-Philosophy-of-the-Human-Person-CG.pdf (LRMDS 14512) |
| `hs-contemporary-philippine-arts-from-the-regions-g12` (52) | Contemporary Philippine Arts from the Regions | New in both | English | https://web.archive.org/web/2025/http://www.deped.gov.ph/wp-content/uploads/2019/01/SHS-Core_Contemporary-Philippine-Arts-from-the-Regions-CG.pdf (LRMDS 14507) |
| `hs-21st-century-literature-g12` (30) | 21st Century Literature | New in both (short name, see "New names") | English | https://web.archive.org/web/2025/http://www.deped.gov.ph/wp-content/uploads/2019/01/SHS-Core_21st-Century-Literature-from-the-Philippines-and-the-World-CG.pdf (LRMDS 14506) |
| `hs-understanding-culture-society-and-politics-g12` (49) | Understanding Culture, Society and Politics | New in both | English | https://web.archive.org/web/2025/http://www.deped.gov.ph/wp-content/uploads/2019/01/SHS-Core_Understanding-Culture-Society-and-Politics-CG.pdf (LRMDS 14522) |
| `hs-physical-science-g12` (23) | Physical Science | New in both | English | https://web.archive.org/web/2025/http://www.deped.gov.ph/wp-content/uploads/2019/01/SHS-Core_Physical-Science-CG_with-tagged-sci-equipment.pdf (LRMDS 14519) |

- `competency` cites the competency code as printed in the 2016 SHS core curriculum guide, not MATATAG or Strengthened SHS. All six guides are in English, so none of the six sets is in Filipino. The two 2016 Filipino core subjects are in Grade 11 in S5.
- **Overlaps writers must avoid.** These existing sets cover nearby ground. The writer reads their titles and stems first, and the duplicate-content lint catches repeats.
  - Physical Science: the Earth and Life Science span sets cover Earth's structure, minerals and rocks; plate tectonics and hazards; cells, genetics and evolution. Also `hs-general-science-g11`, `hs-science-g9` (chemical bonds) and `hs-science-g10`. Use the guide's own strands: formation of elements, chemical properties and bonding as applied, and the history of astronomy and physics, motion, light and relativity.
  - Introduction to the Philosophy of the Human Person: the Personal Development span sets cover self and adolescent development; emotions, stress and coping; relationships, goals and careers. The EsP sets cover sarili, kapuwa and kilos-loob.
  - Understanding Culture, Society and Politics: `hs-araling-panlipunan-g10` (kontemporanyong isyu), `hs-pag-aaral-ng-kasaysayan-at-lipunang-pilipino-g11` and `hs-life-and-career-skills-g11`.
  - 21st Century Literature: `hs-english-literature` and `hs-english-g7`–`g10` (world, Afro-Asian and Anglo-American literature).
  - Contemporary Philippine Arts from the Regions: `hs-mapeh-arts-elements-and-principles` and `hs-mapeh-g7`–`g10`.
  - Media and Information Literacy: the Oral Communication span sets (communication models).
- **Expected counts after the append:** `high_school.json` grows by 6 sets / 120 questions, from 73 / 1,460 today (before C3–C6) to 79 / 1,580. The app total grows from 215 topics / 4,299 questions to 221 / 4,419. Each of C3–C6 adds its own 8 / 160 on top, whichever lands first.
- **Code wiring (in the same append task):**
  - `levelSubjects.ts`: append the six names to `high_school` and update the comment.
  - `gradeSubjects.ts`: set `12:` to the six names, on one line so the lint's shape reader still works. Change the comment from "Grade 12 has no core subjects of its own" to say that Grade 12 lists the 2016 SHS core subjects (S5) plus the 11–12 span sets.
  - No change to `lint-template-content.mjs` or `templateSubjectKeys.mjs`: both read the two files by their shape, and `LEGACY_SPAN_SUBJECTS` stays as it is.
  - Tests: `gradeSubjects.test.ts` counts (last count 0 → 6, and its title); the Grade 12 cases in `templateGradeCatalog.test.ts` and the grade screen and hook tests that expect four Grade 12 subjects (AC5); and the content count tests.
- **Lifespan.** Per S4, SY 2026–2027 is the last year that any learner follows the 2016 curriculum. Both grades are on the Strengthened SHS in SY 2027–2028. In S5, almost all of these subjects sit in Grade 12's 1st semester, which most schools have already finished by January 2027. See Risks.

**Release.** The UI (T3–T7) can ship before any batch, because the picker offers only grades that have sets. Each finished batch can then go out by OTA when Ed says so. Nothing is committed, pushed or sent as an OTA unless Ed asks.

## Risks
| Risk | Mitigation |
| :- | :- |
| An existing set id or item changes and orphans imported topics | No content edit beyond `grades`. `existingTemplatesFrozen.test.ts` (AC9). The id pattern lint stops `-g<N>` from touching old ids. |
| Wrong answers in 1,540 new questions, read by students aged 11 and up | Per-item web check under RULES.md, UNCONFIRMED never ships, a re-check of every FIX by a different agent, and the disclaimer already shown. |
| Content targets ages 6–10 in an app rated and gated 11+ (under-11 refusal since 16 Dec). This affects store age rating, Play Families declarations and parent-consent exposure | Grades 1–3 are batched last; Ed decides (Open question 1). If he keeps them, legal-compliance reviews the store target audience answers before the C9–C11 OTA. |
| A curriculum change: the Strengthened SHS rollout is still settling, the DO 017 text has not been read, and Grade 10's MATATAG year is unclear | Subject names are mapped, so the grades stay correct. `GRADE_SUBJECTS` is one file. The UNVERIFIED items are listed above, and the main session re-reads DO 017 on deped.gov.ph before C1. |
| Bundle size: about 1,540 questions add roughly 550–650 KB of JSON to Elementary and High School (estimate) | The files are still loaded lazily per level and cached. A level is parsed once. Measure the parse time of `high_school.json` on a low-end Android before and after C5. Budget: under 150 ms. |
| A long subject list with Grade 11 (8 subjects) and seven grade options at large text | The `Segmented` wraps. T1 confirms the layout at the largest text size. |
| C12 lifespan and timing. The 2016 curriculum has its last learners in SY 2026–2027 (S4). Most C12 subjects are taught in the 1st semester (S5), so many Grade 12 learners meet them as review, not as current lessons. | Ed decided to build them anyway (23 Dec). The sets stay useful as review for college entrance and for CHED GE subjects that overlap. In May 2027, when SY 2027–2028 starts, the main session tells Ed the sets are out of date. Default then: keep them shipped and do not delete them, because removing a set id orphans imported topics unless it goes through the 18 Dec legacy-id route. Narrow or hide them only if Ed asks. |
| A preference shape change breaks old files | The new field is optional on read, with a defaults test, and version stays 1. |

## Open questions (only Ed can answer; recommended default in bold)
1. **Grades 1–3 in an 11+ app.** Reviewer refuses users under 11, and Grades 1–3 learners are about 6–9. **Default: keep Ed's decision 1 (Grades 1–6) but batch Grades 1–3 last (C9–C11, 16 sets, 320 questions). Ed confirms before C9 starts, or drops them.**
2. ~~**Grade 12.**~~ **CLOSED, Ed 23 Dec 2026:** Grade 12 gets sets for 2016 SHS core subjects, because non-pilot Grade 12 learners still follow the 2016 curriculum in SY 2026–2027 (S4). There are six sets in batch C12, chosen from S5's Grade 12 column.
3. **GMRC and Values Education names.** **Default: keep the subject name "Edukasyon sa Pagpapakatao"** (gradely-app's name, existing ids, one subject across grades). The new set titles can mention GMRC or Values Education. Showing the MATATAG name per grade would need a display label per grade, which is deferred.
4. **Grade 1 Language and Reading and Literacy are taught in the learner's first language** (S1 p.27), which varies by region. **Default: write them in Filipino, with simple sentences.**
5. **Existing span sets.** **Default: keep all 60 as spans in this pass.** Narrowing a set to a single grade needs its content checked against that grade's MATATAG guide first.

## Tasks
Order: design and copy in parallel with the data plumbing, then the UI, then QA, review and tests. Content batches C1–C11 run in the main session in parallel with T3 onward, after T3 lands the new shape and lint.

| # | Owner | Task | Area / files | Done when |
| :- | :- | :- | :- | :- |
| T1 | ui-ux-designer | Grade picker and filtered screens | Both subjects screens, both subject screens, set row grade text, empty state, large text, spoken labels | The UI/UX section in this spec is filled and approved. It reuses `Segmented` and the `TemplateBoardPicker` geometry, adds no new token, and checks contrast and 44 pt targets (AC1, AC11, AC14). |
| T2 | copywriter | Words | `templateImportWords.ts`, `templateBrowseWords.ts`: "GRADE" label, "All", option spoken labels, eyebrow with grade, `describeGrades`, the AC11 empty state and its action, a FAQ sentence in `faqEntries.ts` | The Words section here lists every string with key and place. Voice matches the shipped template screens. |
| T3 | mobile-react-native | Data shape, migration, lint | `templateTypes.ts`, `gradeRanges.ts`, `gradeSubjects.ts`, `levelSubjects.ts` (new names), the 4 content JSON files (`grades` migration only), `lint-template-content.mjs`, `templateSubjectKeys.mjs`, `refile-legacy-templates.mjs`, `existingTemplatesFrozen.test.ts` + the frozen list | The lint passes with the new rules, AC9 holds, typecheck is clean, and the refile and subject-key tests are green. |
| T4 | mobile-react-native | Catalogue filter, preference, hooks, screens | `templateCatalog.ts`, `preferenceTypes.ts`, `preferenceParsing.ts`, `preferenceActions.ts`, `useTemplateSubjects.ts`, `useTemplateBrowse.ts`, `useTemplateQuestionPicker.ts`, new `TemplateGradePicker.tsx`, `TemplateSetRow.tsx`, `TemplateBrowseSetRow.tsx`, the 4 `app/**/templates/*` screens | AC1–AC8 and AC10–AC14 behave as written in the simulator with the current content, and the unit tests listed above are added. Blocked by T1, T2 and T3. |
| T5 | qa-tester | Test plan and missing tests | `src/features/templates/__tests__`, `src/features/preferences/__tests__`, a device script in `docs/qa/reviewer-templates-per-grade.md` | Every AC maps to a test or a device step, and the gaps are filled. |
| T6 | code-reviewer | Review | The T3–T5 diff | No blocking findings against CLAUDE.md (one component per file, memo rows, cleanup, no SQL or network in the new files). |
| T7 | test-runner | Gate | Whole app | `typecheck`, `lint`, `npm test`, `check:ui` and the content lint all pass, with counts reported. Rerun after each content batch. |

Parallel groups: **[T1, T2, T3]** → T4 → T5 → T6 → T7. Content C1…C11 start after T3, in batch order, with each batch followed by a T7 rerun.

**C12 tasks (added 23 Dec).** They are sequential, and C12 can run in parallel with C3–C6.

| # | Owner | Task | Area / files | Done when |
| :- | :- | :- | :- | :- |
| C12a | main session (writer agents, at most 3 at once, at most 4 sets each) | Write the 6 sets, 120 questions | `reviewer-content-web-check/grades/questions/C12.txt` | 20 items per set. Each `competency` cites an S6 guide code. No stem repeats the overlap sets listed under C12. All items are in English. |
| C12b | main session (an independent checker agent, not the writer) | Web-check every item under RULES.md | `grades/results/C12.md` | Every item is OK with an opened source or a calculation. FIX and UNCONFIRMED items are listed. |
| C12c | main session (a different agent from C12b) | Re-check every FIX and replaced item | `grades/results/C12.md` | No UNCONFIRMED is left, and `check-results.py` passes on `grades/`. |
| C12d | mobile-react-native | Append and wire | `high_school.json` (append only), `levelSubjects.ts`, `gradeSubjects.ts`, the tests listed under "Code wiring" | The content lint is clean. `high_school.json` has +6 sets / +120 questions (79 / 1,580 if C3–C6 are not in yet). AC5 as amended holds in the simulator. No existing id or item changes (AC9). |
| C12e | test-runner | Gate | Whole app | `typecheck`, `lint`, `npm test`, `check:ui` and the content lint pass, with counts reported. |

Then tick C12 in the batch table. Nothing is committed, pushed or sent as an OTA unless Ed asks.

AC map addition: AC5 (amended) is covered by C12d and C12e. AC9 and AC15 are covered by C12d and C12e.

AC map:
- AC1, AC14: T1, T4, T5
- AC2–AC8: T4, T5
- AC9: T3
- AC10, AC12: T4, T5
- AC11: T1, T2, T4
- AC13: T4, T5
- AC15: T3, C1–C11, T7

**Clients.** Mobile only (iOS and Android). The feature is offline by design: bundled content and an on-device preference, with no sync and no server.

**Supporting roles.**
- legal-compliance: only if Ed keeps Grades 1–3 (Open question 1). It reviews the store target audience and age answers before the C9–C11 OTA.
- copywriter: T2.
- No finance, SEO or marketing work: there is no money, no public page and no launch.

## UI/UX
Filled by ui-ux-designer (T1), 21 Dec 2026. Reuses `Segmented`, `Card`, `Row`, `EmptyStateWithAction`, `PushedScreenHeader` and the `TemplateBoardPicker` geometry. No new token. Two new feature-local components. The words are placeholders in quotes; T2 writes the final strings.

### Flow
- **Browse:** Settings → From Gradely → Question templates → (pick a grade, 1 tap, once) → subject → sets. The grade is saved per level, so on every later visit it is 0 extra taps.
- **Import:** topic → Import from templates → the same subjects screen with the same grade → subject → tick → Import. The main path has no new step. Picking a grade is optional; "All" is the default and today's behaviour.
- **Back** from a subject screen returns to the subjects screen with the picker as it was left. **After import success, cancel and errors** are unchanged.
- **Where the pick lives:** only on the two subjects screens. The two subject screens (sets) do not repeat the picker. They show a one-line filter note with an exit (below). Reason: one place to change the grade, one place to leave it.

### Screen 1 and 2: subjects (`/settings/templates`, `/topic/[id]/templates`)
Same layout on both. Top to bottom (inside the existing `ScrollView`, gutter 20):
1. `PushedScreenHeader` (unchanged: eyebrow, title).
2. The screen's line (unchanged).
3. **NEW `TemplateGradePicker`**, only for Elementary and High School: eyebrow label "GRADE" over a `Segmented`. Geometry copied from `TemplateBoardPicker` (label `font.eyebrow` 11, letterSpacing 1, `inkMuted`, marginBottom 9; block marginBottom 18).
4. `TemplateSubjectList` (unchanged): only subjects for the chosen grade; each row's "N sets · M questions" counts only that grade's sets.
5. (Board exam shows `TemplateBoardPicker` in the same place as before. The two pickers never show together.)

```
 < Settings
 ELEMENTARY
 Question templates
 Practice questions written by Gradely...
 GRADE
 [ All | 1 | 2 | 3 | 4 |[5]| 6 ]
 +------------------------------------+
 | Filipino          4 sets · 80 q   > |
 | English           ...             > |
 +------------------------------------+
```
**Picker options.** "All", then only the grades from `listGradesWithTemplates(level)`. Visible labels are the bare number ("5", "10"), so seven options fit one row. The spoken label is set per option with `SegmentOption.accessibilityLabel`: "All grades", "Grade 5". Role stays `radio` (read as "Grade 5, radio button, 6 of 7, selected"). The group needs no extra label because every option says "Grade" itself.

**When the picker shows (a refinement of AC1, for tech-lead to approve).** Only when choosing changes something: the level has two or more offered grades and at least one set does not cover all of them. Reason: before the content batches land, Elementary offers only Grades 4, 5 and 6 and every one shows the same 24 span sets. A picker whose options all give the same list is noise and teaches people to ignore it. High School already differs (7–10 against 11–12), so it shows from day one. Rule for T4 as a pure function next to `listGradesWithTemplates`: `hasGradeChoice(level)`. Grades keep appearing as batches land, with no code change.

**Fit at 7 options.** Track width on a 360 dp phone = 360 − 40 gutter − 6 track padding = 314, so 44.9 dp per option; on 375 and wider it is more. Height is 32 drawn plus 6 + 6 `hitSlop`, so every target is 44 tall by at least 44.9 wide. Narrower than 360 dp (rare) is under 44 wide; the options stay at least 24 px, which meets WCAG 2.2 AA (2.5.8).

**Large text: do not use `wrapAtLargeText`.** This changes the spec line "Segmented with wrapAtLargeText". With it, seven options wrap into two columns and four rows (about 176 dp, with a lone "6" in the last row), and the subject list is pushed down. The labels are one or two digits or "All", so they never need wrapping. Without it the segments grow with the text (iOS shrinks to fit, Android caps growth at 1.3x), and a "10" at 1.3x is about 20 dp in a 45 dp segment. Spoken labels carry the full words. AC14 is reworded below. Verify on a device at the largest size, iOS and Android.

**Behaviour.**
- A tap selects at once; the list below changes in the same frame; the save runs in the background (spec "Pick"). No spinner, no toast, no confirmation: the selected segment is the feedback.
- After a pick, a screen reader hears "Grade 5. 8 subjects." through `AccessibilityInfo.announceForAccessibility` (polite), because the list change is otherwise silent. Words from T2.
- Double-tap or a failed save: spec (AC12; a failed save is only logged, the pick holds for the visit).
- A saved grade with no sets is shown as All selected (spec edge 1).
- The picker is not shown for College, Board exam, `other`, no level, or while loading.

**States.**
- Loading: the existing spinner (`ActivityIndicator`), now also while preferences load for Elementary and High School, so "All" never flashes. The data is local and reads in milliseconds, so a skeleton would flicker more than help.
- Empty: a chosen grade can never give an empty subjects list, because the picker offers only grades with sets. `no_level` and `other` states are unchanged.
- Error: preferences that cannot be read open as All (AC10). Nothing is shown to the person.
- Offline: identical. Bundled content and an on-device pick (AC13).

### Screen 3 and 4: subject screens (sets) (`/settings/templates/[subjectKey]`, `/topic/[id]/templates/[subjectKey]`)
Route param `grade` ('1'..'12'), missing or invalid means all grades. Layout:
1. `PushedScreenHeader`: **eyebrow unchanged** (browse: level name; import: "INTO <topic>"). This changes the spec line "the header eyebrow adds the grade". Reason: on the import screen the eyebrow carries the topic you are adding to, and the grade is better said by the filter note, which also has the exit. One way on both screens.
2. In the list header, under the existing read-only line (browse) or as the first row (import): **NEW `TemplateGradeNote`**, shown only when a valid grade is applied: "Showing Grade 5 only" at left (`font.uiRegular` 13.5, `inkMuted`, 6.5:1 on white) and **"Show all grades"** at right, with the same style and pattern as the Select all link (`font.eyebrow` 14, `color.primary`, `minHeight` 44, `accessibilityRole="button"`). It scrolls with the list. Tapping sets the screen's own `grade` param to nothing (`router.setParams`). It does not change the saved pick, so Back still shows the subjects screen at the person's grade.
3. Set rows (browse: collapsed `CardSlice`; import: checkbox plus arrow), sorted by `order`: spans first, then the grade's own set.

```
 < Question templates              < Question templates
 ELEMENTARY                        INTO "WEEK 3 QUIZ"
 Mathematics                       Mathematics
 Read only. To add these...        0 selected          Select all
 Showing Grade 5 only  Show all    Showing Grade 5 only  Show all
 +-------------------------+       [ ] Grades 4 to 6 set A   v
 | Set A                v  |           Grades 4 to 6 · 20 q
 | Grades 4 to 6 · 20 q    |       [ ] Grade 5 set        v
 +-------------------------+           Grade 5 · 20 q
```
**Set rows.** Add the grades text to the count line, never in the title (titles are unchanged and set ids are frozen):
- Browse: "Grade 5 · 20 questions" or "Grades 4 to 6 · 20 questions". The grade comes first so a span and a single-grade set read apart at a glance. Same `font.rowSubtitle` 12.5, `inkMuted`.
- Import: "Grade 5 · 20 questions" plus the existing "5 already in this topic" part. The line may wrap to two lines on a narrow phone or large text; the row already has `minHeight` 60 and no line limit, so nothing is cut.
- The spoken label of both rows includes the grades text before the count ("Set A, Grades 4 to 6, 20 questions"). Add one optional prop `gradesText?: string | null` to `TemplateSetRow` and `TemplateBrowseSetRow`; T4 passes `describeGrades(range)`. College and Board exam rows pass null and look as today.
- A set row stays one touch target as today (browse: whole row; import: checkbox plus a separate 48 dp arrow).

**Import rules** (AC8): Select all, the ticked count, the Import button count and "already in" act only on the listed sets. The selected count and the footer button are unchanged in look.

**Empty state (AC11).** A valid grade where this subject has no sets: the header stays; the body is `EmptyStateWithAction` (icon `topics`) with a title like "No Grade 5 questions here yet", a subtitle that says the subject has sets in other grades, and the action "Show all grades" (same effect as the note). On import the Select all row and the Import footer are hidden in this state, because there is nothing to import. An invalid grade is ignored with no message and all sets show.

**States.**
- Loading, read failed, unknown subject, topic gone: unchanged (spinner, `EmptyStateWithAction` "Try again", `EmptyState`).
- Offline: unchanged, nothing is fetched.
- Changing the grade while a subject screen is open is not possible (the picker is on the screen below). So an empty subject can only come from an old deep link, as the spec says.

### Forms
There is no form. The picker is a choice control with no validation, no submit and no disabled state, except while an import runs: the import subject screen is a different screen from the picker, so the picker is never disabled.

### Copy (marked for T2)
| Place | Must say |
| :- | :- |
| Picker label | "GRADE", uppercase eyebrow, like "BOARD EXAM" |
| Option visible label | "All", then the bare number |
| Option spoken label | "All grades", "Grade N" |
| After a pick (announcement) | the grade, then how many subjects |
| Filter note | "Showing Grade N only", and the action "Show all grades" |
| Set grades text | `describeGrades(range)`: "Grade 5", "Grades 4 to 6" |
| AC11 empty state | title, subtitle that the subject has sets in other grades, action "Show all grades" |
| FAQ sentence | the grade filter is on this phone only and free |
Plain, short, no jargon, Philippine-English like the shipped template screens. "Grade" always, never "Level" (level means Elementary and High School in this app).

### Accessibility
- Every option has a spoken label and a selected state (`Segmented` sets `selected`). The filter note's action is a button with the label "Show all grades".
- Reading order on subjects: header, line, GRADE options in order (All, 1, 2, ...), subjects. On set screens: header, count and Select all (import), filter note, sets.
- Contrast: label `inkMuted` #565E6C on the track `field` #F2F5F9 is 6.0:1; the selected label `ink` #172233 on white is above 15:1; the eyebrow and note `inkMuted` on white is 6.5:1; the action `primary` #123A63 on white is above 11:1. All pass 4.5:1 and are already in the palette.
- Selection is not carried by color alone: the selected segment has a white fill, a border and the darker label, and the screen reader hears "selected". Honest limit: the border (`line` #D0DAE6) is 1.4:1 on the track. The fill difference is faint too, so the label color is doing most of the work. This is the shared `Segmented` look used by every screen (board, schedule, question type); I did not change it. If device testing shows people miss the selected grade, fix it in `Segmented` for all screens, in a separate task.
- Targets: 44 tall for every option (hitSlop), at least 44.9 wide from 360 dp; the note's action 44 tall.
- Dynamic type: picker stays one row, set rows and notes wrap and grow. Motion: none added, so reduce-motion has nothing to respect.
- Keyboard and switch access: native radio group; no gesture-only path.

### New components
| Component | Props | Notes |
| :- | :- | :- |
| `TemplateGradePicker` (NEW, `src/features/templates/components/`) | `grades: readonly SchoolGrade[]`, `grade: SchoolGrade \| null`, `onChoose: (grade: SchoolGrade \| null) => void` | A copy of `TemplateBoardPicker` with the options above. States: selected, pressed (from `Segmented`). Shown through `hasGradeChoice`. |
| `TemplateGradeNote` (NEW, same folder) | `grade: SchoolGrade`, `onShowAll: () => void` | The "Showing Grade N only" line with its action. Used by both set screens, in the list header. |
| `TemplateSetRow`, `TemplateBrowseSetRow` (edited) | new optional `gradesText?: string \| null` | Shown in the count line and the spoken label. |

### Amendments to the spec (for tech-lead to accept or refuse)
1. **AC1:** the picker shows only when `hasGradeChoice(level)` is true. Until C6 lands, Elementary shows no picker; High School shows it.
2. **AC14:** "the grade options stay in one row at every text size (no wrap), every touch target is at least 44 tall and, from 360 dp, 44 wide, and the spoken label of an option is "Grade 5" or "All grades", with its selected state". Replaces "the grade options wrap". The same note changes the flow line "using Segmented with wrapAtLargeText" to plain `Segmented`.
3. **Eyebrow:** the grade goes in the filter note, not the header eyebrow (see Screen 3 and 4).

### Needs user testing
- Whether bare numbers ("5") read as grades without the word; the label "GRADE" above should be enough.
- Whether people notice the selected grade in the shared `Segmented` look (see Accessibility).
- Whether Elementary students expect "Grade 4" sets to include the 4–6 span sets (they do: "Grades 4 to 6" is shown on each).

## Words
Written by copywriter (T2), 21 Dec 2026. Voice follows `docs/brand/voice.md` ("Reviewer templates words") and the shipped `templateImportWords.ts` / `templateBrowseWords.ts`: plain, no contractions in the app, "set" and "questions" (never "items"), numerals for counts, eyebrows in capitals. "Grade" is capitalised before a number ("Grade 5", "Grades 4 to 6", the same text the old span strings used). No word list change is needed, so `voice.md` is unchanged.

Browse reuses the import subject words by spread, so the picker and edge-state words live once, in `templateImportWords.ts`, and the browse screens inherit them.

### Strings in `templateImportWords.ts`
| Key | Final text | Where it shows |
| :- | :- | :- |
| `subjects.gradeLabel` | `GRADE` | Small label over the grade choice, both subjects screens (same style as `boardLabel` "BOARD EXAM"). |
| `subjects.gradeAllOption` | `All` | Visible text of the first option. |
| `subjects.gradeAllSpoken` | `All grades` | Spoken label of the first option. |
| `subjects.gradeGroupSpoken` | `Grade` | Spoken label of the whole choice (the group). |
| `subjects.gradeGroupHint` | `Shows only the templates for the grade you pick.` | Hint of the group. Optional for T1; drop it if the designer says the selected state is enough. |
| `questions.noGradeSetsAction` | `Show all grades` | Button of the empty state. |
| `questions.noGradeSetsActionHint` | `Lists the sets of this subject for every grade.` | Hint of that button. |

Visible grade options are the bare numerals `1` to `12`. The word "GRADE" above them gives the meaning, which keeps seven options on one row. The spoken label always carries the word (below).

### Functions in `templateImportWords.ts`
| Function | Output | Where it shows |
| :- | :- | :- |
| `describeGradeOption(grade)` | `5`, `11`, `12` | Visible text of a grade option: `String(grade)`. |
| `describeGradeOptionSpoken(grade)` | `Grade 5` | Spoken label of a grade option. The selected state is spoken by the control (`selected`), so the label never says "selected". |
| `describeGrades(range)` | one grade: `Grade 5`; a span: `Grades 4 to 6`, `Grades 7 to 10`, `Grades 11 to 12`; null: returns null | The grades of a set, on its count line and in its spoken label. Equal to the old span strings, so nothing reads differently for existing sets. |
| `describeGradeEyebrow(base, grade)` | `ELEMENTARY · GRADE 5`, `HIGH SCHOOL · GRADE 11`, `INTO ALGEBRA · GRADE 7`; with grade null: `base` unchanged | Header eyebrow of the subject screens, built on `describeBrowseEyebrow(level)` or `describeIntoTopic(title)`. Capitals, with " · " between. The grade is last, so a long topic name is cut before the grade; T1 decides truncation. |
| `describeGradeShown(grade)` | `Showing Grade 5` or, with grade null, `Showing all grades` | Screen reader announcement after a pick, because the list changes at once. Not drawn on screen. |
| `describeNoGradeSetsTitle(grade)` | `No sets for Grade 5` | Title of the AC11 empty state. |
| `describeSetLineWithGrades(line, range)` | `20 questions · Grade 5`, `20 questions · Grades 4 to 6`, `20 questions, 5 already in this topic · Grade 5`, `All 20 already in this topic · Grade 5`; with range null: `line` unchanged | Count line of a set row in the import picker. `line` is the output of `describeSetLine`. |

### Strings in `templateBrowseWords.ts`
| Key or function | Final text | Where it shows |
| :- | :- | :- |
| `describeBrowseSetLabel(title, questionCount, isExpanded, range)` | `Show questions in Linear equations, 20 questions, Grade 5`; open: `Hide questions in Linear equations, 20 questions, Grades 4 to 6`. With range null the label is today's, unchanged. | Spoken label of a browse set row. The visible count line is `describeQuestions(n)` + ` · ` + `describeGrades(range)`, for example `20 questions · Grade 5`. The grade stays in the label because a label replaces the visible words. |
| `questions.noGradeSetsSubtitle` (in `TEMPLATE_IMPORT_WORDS`) | `Other grades have sets for this subject.` | Subtitle of the AC11 empty state, on both the import and the browse subject screens. |

The browse screens reuse the import title (`describeNoGradeSetsTitle`), subtitle and action. In `TEMPLATE_BROWSE_WORDS.subject`, add `noGradeSetsSubtitle`, `noGradeSetsAction` and `noGradeSetsActionHint` as references to the import keys, the way `unknownTitle` is done today.

### AC11 empty state, as the person sees it
- Title: `No sets for Grade 5`
- Subtitle: `Other grades have sets for this subject.`
- Button: `Show all grades` (tapping lists every set of the subject).

### Words that did not change (checked)
- Screen titles, back labels and the lines ("Pick a subject. You choose the questions next." and "Read only. To add these, ...") stay. They do not need the grade.
- Subject rows stay "3 sets · 60 questions", counted for the chosen grade.
- No new empty state for the subjects list: only grades with sets are offered (AC1), a saved grade without sets reads as All (edge 1), and a subject without sets in the grade is not listed (edge 3).
- No toast or confirmation for a pick. It is free and instant, so nothing needs saying; the screen reader announcement is the only feedback.
- No price or points words anywhere: choosing a grade costs nothing, and the FAQ line says so.

### FAQ, `faqEntries.ts`, entry "What are question templates?"
Add this sentence after "Board exam students can pick LET, CSE, Nursing or CPA.":

`Elementary and High School students can also pick a grade to see only that grade's sets. It is free and only changes what you see.`

It is true as specced: the grade is a filter held on the phone, with no charge and no server call. It names no grade numbers, because a grade shows only once it has sets. The answer ends with "Importing works without internet and sends nothing to us.", which covers the grade pick too.

### Notes for T1 and T4
- Spoken labels: `Segmented` must accept a spoken label per option, separate from its visible label. If it cannot, T4 adds that prop. Do not use the visible numeral alone, because a screen reader would say only "5".
- Length: the longest line is `All 20 already in this topic · Grades 11 to 12`. T1 confirms it wraps at the largest text size.
- No legal or claims issue: nothing here mentions money, results or an agency.

## Progress log
- [tech-lead] spec written
- [ui-ux-designer] T1 done
- [copywriter] T2 done
- [orchestrator] T1 amendments 1–3 ACCEPTED (picker only when hasGradeChoice; no wrapAtLargeText; grade in the filter note, not the eyebrow; T2's eyebrow strings with a grade are therefore unused, T4 uses the note strings)
- [mobile-react-native] T3 done
- [Ed] Open question 1 answered 21 Dec: KEEP Grades 1–3 (students choose what they review). C9–C11 stay; legal-compliance reviews the store age answers before those batches ship.
- [mobile-react-native] T4 done
- [main] C1 done 21 Dec: 5 sets / 100 Qs, all 100 OK after fixes + re-check; in high_school.json (2,859 Qs, lint clean, template tests pass)
- [mobile-react-native] QA fixes B1, B2 and growth-proof tests done
- [mobile-react-native] C2 done 21 Dec: 8 Grade 7 sets / 160 Qs added to high_school.json (49 sets, 980 Qs; lint clean, 151 topics / 3,019 Qs total; count tests updated; no wording shortened)
- [mobile-react-native] C7 done 22 Dec: 8 Grade 5 sets / 160 Qs added to elementary.json (40 sets, 800 Qs; 191 topics / 3,819 Qs total; content lint clean, 5,299 tests, tsc and lint pass)
- [mobile-react-native] C8 done 22 Dec: 8 Grade 4 sets / 160 Qs added to elementary.json (48 sets, 960 Qs; 199 topics / 3,979 Qs total; content lint clean, 5,299 tests, tsc, lint and check:ui pass)
- [mobile-react-native] C9 done 22 Dec: 6 Grade 3 sets / 120 Qs appended to elementary.json (elementary 54 / 1,080; total 205 / 4,099); content lint, 5,301 tests, typecheck, lint, check:ui pass; uncommitted, not released
- [mobile-react-native] C10 done 22 Dec: 5 Grade 2 sets / 100 Qs appended to elementary.json (elementary 59 / 1,180; total 210 / 4,199); content lint, 5,302 tests, typecheck, lint (0 errors), check:ui pass; uncommitted, not released
- [mobile-react-native] C11 done 23 Dec: 5 Grade 1 sets / 100 Qs appended to elementary.json (elementary 64 / 1,280; total 215 / 4,299); el-reading-and-literacy-g1-0010 stem reworded (duplicated a CSE board item); content lint, 5,305 tests, typecheck, lint (0 errors), check:ui pass; uncommitted, not released
- [tech-lead] C12 amendment written 23 Dec: 6 Grade 12 sets (2016 SHS core, S5/S6), Open question 2 closed with Ed's decision, AC5 amended, C12a–C12e added
- [mobile-react-native] C12d/C12e done 23 Dec: 6 Grade 12 sets / 120 Qs appended to high_school.json (79 / 1,580; total 221 / 4,419); levelSubjects.ts and gradeSubjects.ts wired; 21st Century Literature set title now carries the full DepEd name (txt and JSON; no item changed); content lint, 5,311 tests, typecheck, lint (0 errors), check:ui pass; AC5 not yet seen on a device; uncommitted, not released
