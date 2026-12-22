# Reviewer adults only (18+): copy

Spec: `reviewer-adults-only.md`, task T3. Written 21 Dec 2026 by the copywriter.
Audience: parents who review with their children, and adult reviewees (college, board and other exams).
Status: final words, pending T5 on the items marked **legal**. Voice: plain, short, second person. In the app, no contractions, except Ed's sign-up sentence, which he wrote with them (same exception as "Let's go"). Log in, not sign in, for the account (Reviewer rule).

Banned in every new string below: "11", "13", "under 18", "guardian tick", "birth", "ask a parent before you buy". The old words appear only in "Remove" lines.

---

## 1. Sign-up line and Log in note

Ed's sentence is kept word for word. It is already short, plain and says what the person is doing. No polish needed.

| Key | File | Text |
| :- | :- | :- |
| `signUpAgeNote` | app `src/features/account/components/SignUpAgeNote.tsx` (new), under the Create account button, sign-up tab only | By signing up, you confirm you're 18 or older and agree to the **Terms** and **Privacy Policy**. |
| `legalNote` | app `src/features/account/components/LegalNote.tsx`, Log in tab only (replaces "By continuing you agree to the Terms and Privacy Policy.") | By continuing, you confirm you're 18 or older and agree to the **Terms** and **Privacy Policy**. |

- "Terms" opens `TERMS_URL`, "Privacy Policy" opens `PRIVACY_URL`, as `LegalNote` does today. Both have `accessibilityRole="link"`.
- Same sentence on both tabs, only the opening differs, because a first Google or Apple tap on Log in also makes an account.
- Screen reader reads the sentence as one block. Link names make sense alone ("Terms", "Privacy Policy").

---

## 2. In-app FAQ (`src/features/faq/faqEntries.ts`)

**Remove** the entries "Why does the app ask for my birth month and year?" and "What is different if I am under 13?". Their `withEarnLine` extras go with them.

**Rewrite** `termsInShort` first entry (keep the question as the app has it):

- q: `Who is the Reviewer for?`
- a: `Gradely Reviewer is for adults, 18 or older. That means parents who review with their children, and adults who review for college, board and other exams. One account belongs to one adult. If your child studies on your phone, the account is still yours. The Reviewer is an independent app. It is not made or endorsed by any government agency, exam body or school. Its question templates are practice questions written by Gradely, not actual exam questions. You can write or import your own too. It cannot promise you a pass or any score.`
- **legal:** "If your child studies on your phone, the account is still yours" assumes Ed's OQ5 default (one adult per account, no child profiles). T5 to confirm.

**Edit** `termsInShort` "What am I responsible for?", first two sentences become:

- `Keep your password, or your Google account or Apple Account, to yourself. You are responsible for what happens under your account, including what your child does on your phone.` (rest unchanged)
- **legal:** the "including" clause. T5 to confirm, or drop it.

**Edit** `privacy` "Where is my data stored?":

- `Your topics, questions, exams, answers, scores, profile photo and reminder settings are on your phone only. Your account is on our server: your email, name, User ID, city, how you log in, and your points. Our server is in Singapore. We keep no copy of your topics, so keep a backup.`

**Edit** `privacy` "What leaves my phone?", Earn-on extra only (the last sentence about children goes):

- `When you tap Watch an ad, Google receives your phone's IP address, a device ID used by its ad system, and which ad was shown. It never receives your topics, name, email or account. The ads are not based on your interests.`
- **legal:** T4 decides if a line about Google's ad filters is needed (D2). None added here.

**Edit** `privacy` "Can I delete my account?":

- `Yes. Go to Settings → Profile → Delete my account. It is permanent. It erases your name, email, User ID, city, points, points history and purchase records. Points you hold are lost and not refunded. Your backups can never be opened again. The app erases your topics and exams from that phone. Points you already sent stay with the people you sent them to.`

**Audit, optional:** `howItWorks` "What are question templates?" says "Elementary and High School students can also pick a grade". Better: `If you pick Elementary or High School, you can also pick a grade to see only that grade's sets.` It fits a parent reviewing for a child. (This file is shared with the grade-filter agent, so edit only that clause, per R6.)

---

## 3. What's New 1.0 (`src/features/whatsNew/releases.ts`, lines 30 and 31)

Line 30 becomes:
- `Buy points in the app. Points are not real money. Back up your topics to restore them on a new phone.`

Line 31 becomes:
- `Gradely Reviewer is for people 18 or older, including parents who review with their children.`

---

## 4. Admin (`gradely-reviewer-admin/src/copy/newAccount.ts`, `account.ts`)

| Key | Text |
| :- | :- |
| `newAccount.adultNote` (new, one static line on the form, under the subtitle) | Add only people who are 18 or older. |
| `newAccount.emailHint` | The address they will log in with. |
| `newAccount.passwordHint` | 8 to 72 characters. Give it to them. They can change it with Forgot your password? |

- `adultNote` is the 18+ note for AC19. Plain instruction to the operator, no extra tick.
- `emailHint` and `passwordHint`: "sign in" becomes "log in" (Reviewer word), "the student" becomes "them" (the holder is an adult), and "Forgot password" matches the app's "Forgot your password?".
- `verifiedNote`, `subtitle`, `submit`, `added` stay as they are.

**Remove keys** (nothing replaces them): `birthMonth`, `months`, `birthYear`, `birthYearHint`, `band.guardian`, `band.tooYoung`, `guardian`, `guardianNote`, `error.tooYoung`, `error.guardianRequired`, `details.born`, `details.bornValue`, `details.bornNone`, `details.guardianAgreed`, and in `account.ts` `details.age`, `details.ageOn`, `details.ageNone`.

**Details card label:** no change. "Where the student is" is only a code comment in `AccountPlaceCard.tsx`, not a label on screen (the card rows are City, Region, Place code, Education level). The builder can reword the comment while removing the age rows.

**Optional, internal:** `lists.ts` lines 25, 28 and 30 say "student". The admin calls people "users" elsewhere ("Add a user", "Users"). Suggested: `${total} ${total === 1 ? 'user' : 'users'} picked a city · ${unplaced} have not`; `students: (n) => (n === 1 ? '1 user' : `${n} users`)`; `No users picked a city in this range.` Not needed for AC19 or AC20.

---

## 5. Landing (`gradely-landing/lib/reviewerContent.ts`)

| Line | Key | Now | New |
| :- | :- | :- | :- |
| ~41 | `REVIEWER_HERO.pill` | Reviewer app for students and reviewees | Reviewer app for parents and reviewees |
| ~64 | `REVIEWER_SECTIONS.privacy.lead` | ...your name, email, User ID, city, birth month and year, education level and points. | Your topics, questions, answers and scores stay on your phone. Our server keeps your account: your name, email, User ID, city, education level and points. |
| ~67 | `REVIEWER_SECTIONS.faq.title` | Questions students ask. | Questions people ask. |
| ~187 | `REVIEWER_FAQS[1].a[3]` | the "If you're under 18..." line | **Cut the line.** "The store shows the price before you pay" already covers buying. The answer keeps 3 paragraphs. |
| ~217 | `REVIEWER_BAND.title` | For your students: Gradely Reviewer | Reviewing for an exam? Try Gradely Reviewer |
| ~218 | `REVIEWER_BAND.body` | Students write their own reviewers, then test themselves on their phones. A separate app. | Write your own reviewer, then test yourself on your phone. For adults 18 or older, and parents who review with their children. A separate app. |

**New FAQ entry** (add first in `REVIEWER_FAQS`, so the page says who it is for; the FAQPage data follows the list):
- q: `Who is Gradely Reviewer for?`
- a: `["Adults, 18 or older. That includes parents who review with their children, and adults who review for college, board and other exams.", "One account belongs to one adult. If your child studies on your phone, the account is yours."]`
- **legal:** second paragraph, same note as section 2.

Checked, no change: meta title and description, keywords, h1, lead, "No subscription" line, steps, points facts, privacy points, other FAQs.
Teacher site: the Reviewer band above is the only cross-promo in `lib/content.ts`. No other teacher-page change.

---

## 6. Onboarding and level-step audit (report only, no edits to `features/templates/**` or `features/preferences/**`)

| File:line | Now | Verdict |
| :- | :- | :- |
| `app/onboarding.tsx` | Step headings, Cancel setup, Next, Finish setup, Skip | Fine. |
| `OnboardingWhoStep.tsx:12` | "First, who's reviewing?" | Fine for a parent or a reviewee. |
| `OnboardingWhoStep.tsx:71` | Your name and city are saved to your account... | Fine. |
| `OnboardingLevelStep.tsx:30, 39` | WHAT ARE YOU REVIEWING FOR? | Fine. Already works for both. |
| `OnboardingLevelStep.tsx:18, 21` | Pick one to continue... / Your level is saved... | Fine. |
| `hooks/useOnboarding.ts:71` | Pick what you are studying for to continue. | **Change** to `Pick what you are reviewing for to continue.` It then matches the label above (one word for one thing). |
| `educationLevel/levelWords.ts` | "Changing your level..." lines | Fine. |

---

## Needs legal check

- "If your child studies on your phone, the account is yours" (FAQ, landing FAQ).
- "...including what your child does on your phone" (FAQ, What am I responsible for?).
- Ed's sign-up sentence as enough confirmation (Q-L1, already with T5).
- Cutting the buying line removes the only under-18 buying advice. Confirm no replacement is wanted.
