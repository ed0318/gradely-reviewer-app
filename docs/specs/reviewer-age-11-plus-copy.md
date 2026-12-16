# Reviewer age 11+: final copy (T3)

Spec: `reviewer-age-11-plus.md`. Status: final text for builders, except legal pages, which go to legal-compliance for one pass (spec OQ1) before T6 ships.

Rules used: Reviewer voice (`docs/brand/voice.md`): "Log in", points with "points" (a point only for exactly 1), no contractions in the app, contractions allowed on the legal pages as they already are. Reading level Grade 5 to 6, because readers are 11 and up. No "16" anywhere. No store rating is named in any legal text. The age dialog never says 11 or 13 until it has to (neutral age screen): the number first appears in the refusal and in the guardian line.

---

## 1. App: age dialog (`DeclareAgeDialog`)

| Key | Text | Notes |
| :- | :- | :- |
| `age.dialog.title` | Your birth month and year | Header role |
| `age.dialog.body` | We use these to check that Gradely Reviewer is right for you. We keep the month and year, never the day. | One paragraph under the title |
| `age.dialog.monthLabel` | Month | Field label, always visible |
| `age.dialog.monthPlaceholder` | Pick a month | Nothing pre-filled |
| `age.dialog.yearLabel` | Year | |
| `age.dialog.yearPlaceholder` | Pick a year | |
| `age.dialog.months` | January, February, March, April, May, June, July, August, September, October, November, December | Full names, in order |
| `age.dialog.guardianNote` | Ask your parent or guardian first. They can read our privacy policy at gradely.ph/reviewer/privacy. | Shows only in the `eleven_to_twelve` band, above the tick |
| `age.dialog.guardianLabel` | My parent or guardian agrees | The tick. Ed's exact wording. Unticked at first |
| `age.dialog.guardianA11yLabel` | My parent or guardian agrees, checkbox | Role checkbox, state checked or not |
| `age.dialog.continue` | Continue | Disabled until month and year (and the tick, if shown) are set |
| `age.dialog.continueBusy` | Please wait | Accessible label while the request runs |
| `age.dialog.continueDisabledHint` | Pick your month and year to go on. | `accessibilityHint` when disabled and no tick is shown |
| `age.dialog.continueDisabledHintGuardian` | Tick the box to go on. | `accessibilityHint` when disabled only for the tick |
| `age.dialog.cancel` | Cancel | Quiet button. Ends a Google or Apple sign-in with nothing created |

Offline on Continue (AC8): reuse the existing offline message from `describeAccountError`: "You appear to be offline. Connect and try again."

## 2. App: under-11 refusal (same card, replaces the fields)

| Key | Text | Notes |
| :- | :- | :- |
| `age.refusal.title` | Gradely Reviewer is for ages 11 and up | Header role. Announced when it opens (live region) |
| `age.refusal.body` | We could not make an account. Sign-up stays closed on this phone for 24 hours. This phone keeps only the time you tried, not your birth date, and nothing was sent to us. You are welcome to come back when you are 11 or older. | Never suggests changing the date. Updated 16 Dec: the phone keeps the time of the refusal for 24 hours |
| `age.refusal.close` | Close | Button |

Same text for: the dialog after Continue, the session block on Create account, Google and Apple (AC5), and a server `age_too_young` (AC11).

## 3. App: error mapping (`describeAccountError.ts`)

| Key / code | Text |
| :- | :- |
| `AGE_NOT_GIVEN` (replaces `AGE_NOT_CONFIRMED`; for `age_confirmation_required` when the dialog cannot open) | Tell us your birth month and year to finish making your account. |
| `age_too_young` | Open the refusal (section 2). If shown as a plain message: Gradely Reviewer is for ages 11 and up. |
| `guardian_agreement_required` | Ask your parent or guardian, then tick the box to go on. |
| `validation_failed` on `birth_month` or `birth_year` | Use the field message from section 4. Fallback: Pick your birth month and year again. |

## 4. API messages (reviewer-api)

| Where | Key | Text |
| :- | :- | :- |
| `ApiErrorCode::AgeTooYoung` (422) | message | Gradely Reviewer is for ages 11 and up. |
| `ApiErrorCode::GuardianAgreementRequired` (422) | message | Ask your parent or guardian, then tick the box to go on. |
| `ApiErrorCode::AgeConfirmationRequired` (422; replaces "Confirm you are 16 or older to finish making your account.") | message | Tell us your birth month and year to finish making your account. |
| Form Request | `birth_month.required` | Pick your birth month. |
| Form Request | `birth_year.required` | Pick your birth year. |
| Form Request | `birth_month.integer`, `birth_month.between` | Pick a real month. |
| Form Request | `birth_year.integer`, `birth_year.between` | Pick a real year. |
| Form Request (future month or year) | `birth_month` custom | That month has not come yet. Pick your real birth month and year. |
| Form Request | `guardian_agreed.boolean` | Tick the box or leave it empty. |

The old `age_confirmed.accepted` message ("Tick the box to confirm you are 16 or older.") is deleted. The mock server (`mockServer.ts`) uses the same texts.

## 5. App: Buy points

### "Ask a parent before you buy" (`AskParentBeforeBuying`; under 13 or age not known; every visit)

| Key | Text | Notes |
| :- | :- | :- |
| `buy.parent.title` | Ask a parent before you buy | Header role |
| `buy.parent.body` | Buying points costs real money. Show a parent or guardian the packs and the price, and ask if you can buy. | |
| `buy.parent.storeNote` | Google Play or the App Store may ask them to approve it too. | Hedged on purpose; we do not control the store |
| `buy.parent.continue` | Continue | Shows the packs |
| `buy.parent.back` | Not now | Goes back. Quiet button |

### "Points are not real money" (`PointsNotMoneyNote`; everyone; above the Buy button)

| Key | Text |
| :- | :- |
| `buy.notMoney.text` | Points are not real money. You cannot sell them or change them into money. They pay for exams in the app. |

Matches the FAQ ("no cash value: you cannot sell them or change them into money"). Spoken as one label.

## 6. App: FAQ (`faqEntries.ts`)

Changed answers. Text not listed stays as it is.

**TERMS IN SHORT, "Who is the Reviewer for?"** (replace the answer)
> Students and people reviewing for exams, aged 11 and up. When you make an account, you give your birth month and year. If you are 11 or 12, a parent or guardian must agree, and you tick a box to say they do. You are still a minor in the Philippines until 18, so read the terms and privacy policy with a parent or guardian, and ask them before you buy points. The Reviewer is an independent app. It is not made or endorsed by any government agency, exam body or school. It has no question bank: you write or import your own. It cannot promise you a pass or any score.

**New entry, PRIVACY, after "Where is my data stored?":** `q`: Why does the app ask for my birth month and year?
> We use them to check that you are old enough, to know if a parent or guardian must agree, and to set up the right buying steps. We keep only the month and year, never the day. If you are 11 or 12, we also keep that you ticked the parent box, and when. All of it is erased when you delete your account. If you gave the wrong month or year, email support@gradely.ph.

Earn-only line (use `withEarnLine`): It also sets which ads you see.

**New entry, TERMS IN SHORT, after "Who is the Reviewer for?":** `q`: What is different if I am under 13?
> Before you buy points, the app asks you to ask a parent or guardian first. Everything else works the same, including sending and receiving points.

Earn-only line (use `withEarnLine`): If you watch ads, they are marked as made for children, and we ask Google for ads that are fine for children and families or, on iPhone, for most ages with a parent's guidance.

**PRIVACY, "Where is my data stored?"**: change "your email, name, User ID, city, how you log in, and your points" to "your email, name, User ID, city, birth month and year, how you log in, and your points".

**PRIVACY, "Can I delete my account?"**: change "It erases your name, email, User ID, city, points," to "It erases your name, email, User ID, city, birth month and year, points,".

**PRIVACY, "What leaves my phone?" Earn-only line** (append): If you are under 13, the ad is marked as made for children.

**POINTS, "Do points expire?"**: unchanged. It already says points have no cash value.

## 7. App: What's New (`releases.ts`, version 1.1)

Replace line 27 ("Sign-up asks you to confirm that you are 16 or older.") with these two lines, in this place:

| Key | Text |
| :- | :- |
| `whatsNew.1_1.age` | Gradely Reviewer is now for ages 11 and up. Sign-up asks for your birth month and year, and ages 11 and 12 need a parent or guardian to agree. |
| `whatsNew.1_1.buy` | Buy points now says that points are not real money, and asks you to ask a parent first if you are under 13. |

## 8. Landing: `gradely-landing/lib/reviewerLegalContent.ts`

All text uses the file's curly apostrophes and "**bold**" style. Quote marks around the old text are for finding it, not part of the new text. Page dates: set `REVIEWER_POLICY_LAST_UPDATED`, `REVIEWER_TERMS_LAST_UPDATED` and `REVIEWER_DELETE_ACCOUNT_LAST_UPDATED` to the day this ships (planned `"16/12/2026"`), and add a header comment: `// 16/12/2026: minimum age 11, birth month and year, parent or guardian tick for ages 11 and 12, ads and buying for under 13 (gradely-reviewer-app/docs/specs/reviewer-age-11-plus.md).` Edit the 13 Dec comment on line 25 so it no longer says "minimum age 16".

### 8.1 Privacy summary (`REVIEWER_PRIVACY_SUMMARY`, first point)
Change "sign-in, name, User ID, city and points" to "sign-in, name, User ID, city, birth month and year, and points".

### 8.2 Privacy, "What we collect" > "On your account:"
Replace the line "That you confirmed you are 16 or older, and when. We never ask for your birthday." with:
1. Your birth month and year, and when you gave them. If you are 11 or 12, also when your parent or guardian agreed (you tick a box in the app). We never ask for the day you were born, or for your parent’s name, email or phone.
2. If you made your account before the app asked for your birth month and year: the time you ticked the age box at sign-up, kept instead. (As shipped after the legal pass.)

### 8.3 Privacy, "Ads for points"
Replace the paragraph starting "The ads are not based on your interests…" with:
> The ads are not based on your interests or on other apps and sites you use. For everyone, we set Google’s filters to ads rated for teens or younger audiences, and we block ads about gambling, dating, sex and alcohol. If you are under 13, we also tell Google that the ad is for a child, and we ask for ads that are fine for children and families or, on iPhone, for most ages with a parent's guidance.

### 8.4 Privacy, "When we look at your account" list
Replace "Your city or municipality, with its province and region, and your 16-or-older confirmation." with: "Your city or municipality, with its province and region, and the time you gave your age at sign-up."

### 8.5 Privacy, "Keeping and deleting your data"
- First retention line: change "Account data, including your city, purchases and points history:" to "Account data, including your city, birth month and year, purchases and points history:".
- Deletion paragraph: change "It erases your name, email, User ID, city, your 16-or-older confirmation, sign-in links," to "It erases your name, email, User ID, city, your birth month and year, when you gave them, any parent or guardian agreement, sign-in links,".

### 8.6 Privacy, age section
Heading: "Your age, and if you are under 18". Replace the paragraphs (and the 13 Dec comment) with:
1. Gradely Reviewer is for people aged 11 and up. Please don’t make an account if you are younger. If we learn that an account belongs to someone younger than 11, we will close it and delete its data.
2. When you make an account, we ask for your birth month and year. We use them to check your age, to know if a parent or guardian must agree, and to set up the right ads and buying steps. If you are not old enough, we make no account and nothing is sent to us. Your phone keeps only the time you tried, not the month and year you gave, so sign-up stays closed on that phone for 24 hours. After that it no longer counts, and the app deletes it. On iPhone, removing the app may not remove it. (Updated 16 Dec for decision 7.)
3. If you are 11 or 12, you also tick a box to say your parent or guardian agrees. We keep that you ticked it, and when. We do not ask for their name, email or phone, and we do not contact them. Please ask them before you tick.
4. Many people who use Gradely Reviewer are still minors in the Philippines (under 18). We wrote this page so you can read it yourself. If something isn’t clear, ask a parent, guardian or teacher, or write to us at support@gradely.ph.
5. We ask only for what the app needs: your name, email, city and birth month and year (not the day you were born, your street, school or exact location) and, if you want, a photo that stays on your phone.
6. If you are under 13, the app asks you to ask a parent or guardian before you buy points. Ads, if you choose to watch them, are never based on your interests. For you, they are also marked as made for children. See Ads for points.
7. A parent or guardian of a user under 18 can ask us to see, correct or delete that user’s account data by writing to support@gradely.ph. To fix a wrong birth month or year, write to us too.

### 8.7 Terms summary (`REVIEWER_TERMS_SUMMARY`, first point)
"Gradely Reviewer is for students and people reviewing for exams, aged 11 and up. It is an independent app, not made or endorsed by any government agency, exam body or school."

### 8.8 Terms, "Who it is for"
1. Students, and people reviewing for exams, including board exams, aged 11 and up.
2. You must be at least 11 to make an account or use Gradely Reviewer. If you are 11 or 12, a parent or guardian must agree before you make an account. If we learn that an account belongs to someone younger than 11, we will close it and delete its data. A parent or guardian can ask Google Play or the App Store about a refund of points bought on it.
3. If you are under 18, you are still a minor under Philippine law. Please read these terms and our privacy policy with a parent or guardian, and ask them before you buy points. If you are under 13, the app asks you to ask a parent or guardian before you can buy.

### 8.9 Terms, "Your account"
Replace "By making an account, you confirm that you are 16 or older." with:
> By making an account, you confirm that the birth month and year you give are true. If you are 11 or 12, you also confirm that your parent or guardian agrees to you using Gradely Reviewer.

### 8.10 Delete-account page
- "Can’t open the app?": change "A parent or guardian of a user aged 16 or 17 can also ask, at the same address." to "A parent or guardian of a user under 18 can also ask, at the same address." (keep the `[CHECK] Lawyer` comment).
- "What is deleted": change "Your city or municipality, and the record that you confirmed you are 16 or older." to "Your city or municipality, your birth month and year, when you gave them, and when your parent or guardian agreed, if they did."

### 8.11 Tests (`reviewerLegalContent.test.ts`, lines 115 to 119)
Update the expected strings to 8.2 item 1, the 8.5 deletion sentence and the 8.10 deleted-list line. Rename the test to "lists the birth month and year on the account and among what deletion erases".

## 9. Voice guide
`docs/brand/voice.md` updated: the Reviewer audience is 11 and up, and the age words are in the Reviewer ads table.

## 10. Flags for legal-compliance
1. Parent agreement is a tick only. Nothing contacts or checks the parent. The legal text says so ("we do not contact them"). Confirm that is enough under the Data Privacy Act for ages 11 and 12.
2. "Marked as made for children" and "ads rated for young audiences" describe the child-directed tag plus the G (Android) and PG (iOS) ceiling. No rating is named in any text. Check the wording against Google's and Apple's definitions.
3. 8.2 item 2 keeps the old age-box record for accounts made 13 to 16 Dec. It avoids the number. Confirm that disclosing it this way is enough.
4. 8.4: the admin app shows only the time the age was given. Birth month and year never reach it, but the owner can read the database. The existing "see all of the account data" line is kept. Confirm.
5. "Apple ID" still appears in Terms "Your account" (voice guide says "Apple Account"). Not changed here.
6. App Store and Play ratings and forms stay in release gate G1. No rating appears in this copy.
