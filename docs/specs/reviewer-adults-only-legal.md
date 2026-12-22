> Draft prepared with AI assistance on 21 Dec 2026. Not legal advice. Have a lawyer licensed in the Philippines review it before publishing.

> AI legal analysis (T5, senior-lawyer) prepared on 21 Dec 2026. Not legal advice and not from a licensed lawyer. Have a lawyer licensed in the Philippines confirm it before relying on it.
> **T5 status: approved with changes.** Review completed 21 Dec 2026. T8 may build from this file. Changed blocks: P3, P5, P10, T2, T3, D1. New block: T-A. Every other block in §2 to §4 is approved as T4 wrote it.
> How to read it: every T5 change is marked **[T5]**, and replaced words are struck through (~~old~~). Where a block has a line "**[T5] Final text**", T8 copies only what follows that line and ignores the struck text above it. T5's answers are in §9; strings T6 must follow are in §9.3.

# Reviewer adults only (18+): legal text and store-forms checklist

Spec: `reviewer-adults-only.md`, task T4 (legal-compliance). Reviewed by T5 (senior-lawyer) in this file, §9.
Copy source: `reviewer-adults-only-copy.md` (T3), including its "Needs legal check" items (answered in §8).
Target file for T8: `gradely-landing/lib/reviewerLegalContent.ts` (line numbers below are from 21 Dec 2026). Do not edit gradely-landing before T5 signs off.
Ed's rules kept: no business name, registration or address. Ed runs the app alone, so the text says "owner" or "administrator", never "team" or "staff".

---

## 1. What the code will do after this change (checked 21 Dec 2026)

Every sentence below rests on these facts. If the build differs, change the text with it.

| Fact | Evidence |
| :- | :- |
| `users` has no birth month/year, age time or guardian time | `create_users_table.php` today: no age columns (T1 done). Columns: name, email, password, User ID, place (code, city, province, region), Google/Apple ids, Apple token, email confirmed, balance, sendable, backup key, token version, `education_level`, `education_level_other` (60) |
| Sign-up asks no age; the record of the 18+ confirmation is only `created_at` | Spec decision 3, "Out" list |
| Ads: ~~Android max rating G, iPhone T~~ **[T5]** max rating G on Android and iPhone (OQ3 decided, §9 Q-L3); `tagForChildDirectedTreatment` false and `tagForUnderAgeOfConsent` false for everyone; personalisation off; every request non-personalised | Spec D2; `adRequestOptions.ts` (`requestNonPersonalizedAdsOnly: true`) unchanged. **[T5]** Not built yet on 21 Dec: `adRequestConfiguration.ts` still has the under-13 branch and T on iPhone. P5 is true only once T6 ships G on both |
| Blocked ad categories (gambling, dating, sex, alcohol) | **Not in code.** AdMob console setting. Ed confirms before release (§7, C3) |
| An operator can still make an account on request, with an `account_created` audit row | Spec AC19 (admin form stays, age fields go) |
| Deleting a minor's account uses the normal deletion | `php artisan accounts:delete` → `AccountService::deleteAccountForOperator` (same as the app, plus audit row) |
| `is_under_13: false` stays in the payload (D1) | A constant, not personal data. No legal text needed |
| Server backups made before the wipe hold birth data for at most 14 days | Spec R4. The existing line "Copies in our server’s backups: up to 14 days after the data is deleted" already covers it, so **no new line** ~~(default; T5 confirms)~~ **[T5]** confirmed, §9 point 10 |
| **[T5]** The server has no way to suspend or freeze an account. "Close" can only mean delete | No suspend or block code in `gradely-reviewer-api/app`; only `accounts:delete` and the admin delete |
| **[T5]** What a parent or child types can reach the server in five places: the account name, an exam's name, the "Other" education text, feedback, and a screenshot | `create_users_table.php`; live privacy policy, "What we collect" and "Sending us feedback" |
| **[T5]** Onboarding asks "First, who's reviewing?" above the first and last name boxes. A parent could type the child's name, which is then saved on the server and shown to people they send points to | `OnboardingWhoStep.tsx:18`. Fix in §9.3 |

---

## 2. Privacy policy (`/reviewer/privacy`)

### P1. `REVIEWER_PRIVACY_SUMMARY[0]` (line 102), replace the whole text

> Your topics, questions, exams and scores live on your phone. Our server keeps your account: sign-in, name, User ID, city, education level, and points, and Gradely Reviewer’s owner can see all of it.

### P2. "Who we are", `p[0]` (line 112), replace

> Gradely Reviewer is a study app for adults: parents who review with their children, and people reviewing for college, board and other exams. It is made by the maker of Gradely, the teacher app. “We” means Gradely Reviewer’s owner, who runs it and decides how the data below is used: the personal information controller under the Data Privacy Act of 2012.

Why: the old text said "made by the team behind Gradely" and "the team that runs it". Ed works alone, so "team" was not accurate.

### P3. "What we collect", "On your account" list

- **Delete** the item at line 127 ("Your birth month and year, and when you gave them…").
- **Delete** the item at line 128 ("If you made your account before the app asked for your birth month and year…").
- **Add** a new string right after the "On your account" block (before "If you send us feedback"):

> ~~The app never asks for your birthday or your age.~~ When you sign up, you confirm that you are 18 or older. We keep no separate record of that, only the date your account was made.

**[T5] Final text** (asking someone to confirm 18+ is a question about age, so "never asks your age" was not quite true):

> The app never asks for your birthday or your exact age. When you sign up, you confirm that you are 18 or older. We keep no separate record of that, only the date your account was made.

### P4. "Your city or municipality", second list item (line 164), replace

> Count users per city, as a number only, to decide where to tell more people about Gradely Reviewer. Only Gradely Reviewer’s administrator sees the counts.

(Audience wording only: "students and reviewees" becomes "people".)

### P5. "Ads for points", the filter paragraph (line 316), replace

> The ads are not based on your interests or on other apps and sites you use. ~~We set Google’s filters to ads rated for general audiences on Android, and for teens or younger on iPhone, and we block ads about gambling, dating, sex and alcohol.~~ Gradely Reviewer is for adults, so the ads are not marked as made for children. ~~If your child studies on your phone, you decide whether they watch ads.~~

~~If Ed picks G on both platforms (OQ3 / Q-L3), use instead: "…We set Google’s filters to ads rated for general audiences, and we block…".~~

**[T5] Final text** (G on both, §9 Q-L3):

> The ads are not based on your interests or on other apps and sites you use. We set Google’s filters to ads rated for general audiences, and we block the ad categories for gambling, dating, sex and alcohol. No filter is perfect, so tell us if a wrong one gets through. Gradely Reviewer is for adults, so the ads are not marked as made for children. They are for you to watch, not your child.

Why: the old last sentence let a child watch ads that we tell Google are not for children. It also clashed with our own terms, which say ad points are for ads you watch "yourself" (terms, line 648).

Replace the `[CHECK]` comment above it (line 315). **[T5] Final text:**

```ts
// [CHECK] reviewer-adults-only.md D2 and OQ3 (T5: G on both): buildAdRequestConfiguration android G / ios G, both child tags
// false, personalisation disabled; requestNonPersonalizedAdsOnly on every request (allow-list test). The blocked categories
// are AdMob console settings, not code: Ed confirms them before release. If iPhone goes back to T, change this sentence first.
```

### P6. "Ads for points", the closing note (line 328), replace

> Saw an ad that seems wrong for a study app? Write to us at support@gradely.ph and tell us what it showed, so we can block it.

### P7. "When we look at your account"

- List item at line 378, replace:

> Your city or municipality, with its province and region, and your education level.

- Paragraph at line 386, replace "to make an account when you or your parent or guardian ask us to," with "to make an account when you ask us to,". Full text:

> We use it to answer you when you write to us, to check purchases and handle refunds, to fix points, to carry out a request to delete an account, to make an account when you ask us to, to find and stop fraud such as bots, faked ad views or several accounts, and to count accounts, buyers and users per city, as numbers only.

### P8. "Keeping and deleting your data", first retention item (line 439), replace

> Account data, including your city, education level, purchases and points history: until you delete your account.

### P9. "Keeping and deleting your data", deletion paragraph (line 452), replace

> [Delete your account](/reviewer/delete-account) in **Settings**: tap your name, then **Delete my account**. Or email us. It erases your name, email, User ID, city, sign-in links, your education level, points, points history, purchase records, your record of points you sent, any codes, and the key your backups are locked with. We also ask RevenueCat to delete its copy of your purchase records. If you signed in with Apple, we also tell Apple to remove Gradely Reviewer from your Apple Account. The app then erases your city, photo, topics, exams and music from that phone.

### P10. Replace the whole section "Your age, and if you are under 18" (lines 481–493)

New heading: **"Gradely Reviewer is for adults"** (keep it in the same place in the list).

T4's draft, replaced by T5:

- ~~"… The app does not ask for your birthday or your age."~~
- ~~"… What they type stays on your phone, like your own topics, except an exam’s name and number of items, which go to your points history. So keep your child’s full name out of exam names, and out of any screenshot you send us."~~ Not true as written: see the five places in §1.
- ~~"… we will close it and delete its data …"~~ There is no "close", only delete, and bought points need a step first (§9 point 5).
- ~~"… makes it in the admin app with the details you give us: your name, email address, and a first password we give you."~~ An account we make skips the sign-up line, so we ask the person to say they are 18 or older.

**[T5] Final text:**

```ts
{
  h: "Gradely Reviewer is for adults",
  p: [
    "Gradely Reviewer is for people 18 or older. When you make an account, you confirm that you are. The app does not ask for your birthday or your exact age.",
    "One account belongs to one adult, so put your own name on it, not your child’s. If your child studies with the app on your phone, they use your account, and the account is still yours. The topics, questions and answers they type stay on your phone, like your own, unless you back them up or share them. A few things do reach us: an exam’s name and number of items, what you type if you pick Other as your education level, and anything you send us in feedback or a screenshot. Please keep your child’s name out of those.",
    "If we learn that an account belongs to someone under 18, we will delete the account and its data, as described in Keeping and deleting your data. If points were bought on it, we write to the email on the account first (see Who it is for in our terms). A parent or guardian can tell us at support@gradely.ph.",
    "You can also ask us at support@gradely.ph to make your account, for example if signing up in the app does not work. We make accounts only for people 18 or older, so please say in your email that you are. Gradely Reviewer’s owner then makes it in the admin app with your name and email address, and gives you a first password. You can change it with **Forgot your password?** in the app. We also keep a record that we made it (see When we look at your account).",
  ],
},
```

Removed with the old section: the minimum age 11, birth month and year, the 11–12 guardian tick, the operator-made account for 11–12, the under-11 refusal and its 24-hour phone record, the "many users are minors" line, under-13 buying and ads, and the parent's right to see or correct an under-18 user's data.

### P11. Header change-log comment (add after the 20/12/2026 line, before "Set both to the day…")

```ts
// 21/12/2026: adults only, 18 or older (gradely-reviewer-app/docs/specs/reviewer-adults-only.md, legal text in
// reviewer-adults-only-legal.md). No birth month or year, guardian tick, under-11 refusal or under-13 ads any more;
// the 18+ confirmation is the sign-up line, recorded only by the account's created_at. Replaces the 16/12/2026 age notes
// and the age parts of the 16/12/2026 admin-made-account note. Ship with the API deploy (prod wipe) and both OTAs, never before.
```

Leave the earlier dated notes as they are (allowed by AC22).

### P12. Dates

`REVIEWER_POLICY_LAST_UPDATED`, `REVIEWER_TERMS_LAST_UPDATED` and `REVIEWER_DELETE_ACCOUNT_LAST_UPDATED` move to the release day (dd/mm/yyyy).

---

## 3. Terms (`/reviewer/terms`)

### T1. `REVIEWER_TERMS_SUMMARY[0]` (line 519), replace

> Gradely Reviewer is for adults, 18 or older, including parents who review with their children. It is an independent app, not made or endorsed by any government agency, exam body or school.

### T2. "Agreeing to these terms", `p[0]` (line 531), replace

> ~~By creating an account or using Gradely Reviewer, you confirm that you are 18 or older, and you agree to these terms and to our privacy policy.~~

**[T5] Final text** (a child who uses the parent's phone is "using" the app, so use alone cannot be the 18+ confirmation; it now matches the sign-up line and the Log in line):

> By making an account or logging in, you confirm that you are 18 or older. By making an account or using Gradely Reviewer, you agree to these terms and to our privacy policy.

### T3. "Who it is for" (lines 548–554), replace the whole `p` array

T4's draft, replaced by T5:

- ~~"… You supervise that use and are responsible for it, including the points spent and the ads watched on your account."~~ It accepted that a child watches the ads (see P5).
- ~~"If we learn that an account belongs to someone under 18, we will close it and delete its data. A parent or guardian can ask Google Play or the App Store about a refund of points bought on it."~~ Deleting first would erase our purchase record before anyone could ask for a refund (§9 point 5).

**[T5] Final text:**

```ts
p: [
  "Adults, 18 or older: parents who review with their children, and people reviewing for college, board and other exams.",
  "You must be 18 or older to make an account. One account belongs to one adult, in that adult’s own name. Do not make an account for a child.",
  "If your child studies with Gradely Reviewer on your phone, they use your account. You supervise that use and are responsible for it, including the points spent. Ads for points are for you to watch, not your child.",
  "If we learn that an account belongs to someone under 18, we will delete the account and its data. If points were bought on it, we will first write to the email on the account and wait 14 days, so a parent or guardian can ask Google Play or the App Store for a refund. If the store says no, write to us at support@gradely.ph. This does not take away any right the law gives the minor or their parent or guardian.",
],
```

Ed has to keep the 14-day promise by hand: the wait is not in the code. Deleting afterwards is the usual `accounts:delete`.

### T4. "Your account", `p[0]` (line 558)

**Delete** "By making an account, you confirm that the birth month and year you give are true…". The 18+ confirmation now sits in "Agreeing to these terms". Nothing else in this section changes.

No other terms section mentions age. "Buying points" needs no under-18 line (copy item 4, §8).

### T-A. **[T5, new]** Licence covers the child's studying (lines 720 and 753)

The licence is now "for your own studying" only. A parent who reviews with a child would break it on the first day. Change only these words:

- "Your questions and what you share", line 720: ~~You may use them for your own studying, and share them~~ → **[T5] Final text:** `You may use them for your own studying and your child’s, and share them` (rest of the string unchanged).
- "What belongs to whom", line 753: ~~to use the app for your own studying for as long as~~ → **[T5] Final text:** `to use the app for your own studying and your child’s, for as long as` (rest of the string unchanged).

---

## 4. Delete-account page (`/reviewer/delete-account`)

### D1. "Can’t open the app? Ask us by email", line 870, replace

> If an account belongs to someone under 18, their parent or guardian can ask us to delete it at the same address. ~~We will check with the email on the account before we delete it.~~

**[T5] Final text** (the old check let the minor block the request by not answering; §9 point 7):

> If an account belongs to someone under 18, their parent or guardian can ask us to delete it at the same address. We first write to the email on the account. If that does not settle it, we may ask for one document that shows you are the parent or guardian. Please do not send one until we ask. We use it only to check, then delete it.

Keep the `[CHECK]` comment above it, reworded:

```ts
// [CHECK] Licensed lawyer: which document to accept from a parent or guardian (reviewer-adults-only-legal.md §9 point 7).
// Ed deletes that document from the support inbox by hand once checked; it must not sit there for the usual 2 years.
```

### D2. "What is deleted", list item at line 893, replace

> Your city or municipality.

(The next item, education level, stays as it is.)

### D3. Date: see P12.

---

## 5. Notes for T8 (frontend-react)

- `reviewerLegalContent.test.ts` lines 134 and 157 find the section by its old heading. Point them at "Gradely Reviewer is for adults" and assert: "18 or older" present; none of "birth", "guardian agreed", "under 13", "under 11", "aged 11" in any of the three pages' body text.
- The page builds section anchors from headings, and nothing in the repo links to the old `#your-age…` anchor (grep 21 Dec). No redirect needed.
- AC22 grep: the remaining hits in this file are ~~the earlier dated comments only~~ **[T5]** the dated change-log comments (old ones and the new P11 one), plus the word "guardian" in the approved text of P10, T3 and D1 and the D1 comment. Those are allowed: they are about a parent's rights, not the removed tick. T10 should read AC22 that way.
- **[T5]** Also assert that no Reviewer page says "never asks for your birthday or your age", and that both licence lines (T-A) say "your child’s".

---

## 6. Store forms checklist (Ed, after the build; not build tasks)

Do these on release day, in this order. ~~Until they are done, the store listings are stricter than the app, which is the safe direction (spec R2).~~

**[T5]** That is not right, and spec R2 has the same mistake. The Play listing still includes children (9–12, 13–15), and Play's Families rules then require child-safe ad handling for them. After the Android OTA the app stops doing that. So send C1 **before** the Android OTA, and keep the app in its testing tracks until Google accepts it. The risk is small while only testers have the app, and real once it is public.

**Google Play Console** (App content)
- [ ] C1. **Target audience and content:** tick **18 and over** only; untick 9–12, 13–15 and 16–17. The app then leaves Families. Google reviews the change ("up to 7 days or longer").
- [ ] C2. **Appeal to children:** answer the "unintentional appeal" question honestly, after T5's Q-L2 answer. Google says a listing with "youthful animation or young characters" can be rejected, so the listing art must not look made for children. **[T5]** That means no child characters, no classroom cartoons, and no "for kids" wording. Say plainly that Elementary and High School practice sets are there for parents to review with their children. Do not hide them.
- [ ] C3. **Restrict minor access** (now available, because the audience is 18+ only): ~~tick it, unless T5 advises against~~ **[T5] decided: tick it.** It stops accounts that Google thinks belong to minors from getting the app, which fits the terms. It is the only real age control left, because the app has no tick and no age field. Read the Console text before you tick. Cost: an adult whose Google account has a wrong birthday cannot get the app until they fix it with Google.
- [ ] C4. **Ads page:** if Play still asks whether ads reach children or users of unknown age, ~~answer **No**~~ **[T5]** do not just answer "No". Read the exact words first. The audience is 18+ only, but the app does not check ages. If the question is about your target audience, "No" is true. If it is about users whose age you do not know, stop and ask T5.
- [ ] C5. **App access:** remove the 11–12 test login; keep one adult test login.
- [ ] C6. **Data safety → Personal info → Other info:** replace the contents. It was birth month and year, the guardian time and the old age tick. It is now **education level and the "Other" text** (up to 60 characters). Collected Yes, Shared No, Required, purposes **App functionality, Account management**. Drop "sets the child ad settings and the parent screen on Buy". (Education level was never declared on either store: see issue I1.)
- [ ] C7. **Data safety, everything else:** no change (ad rows, location, IDs, delete-account URL `https://gradely.ph/reviewer/delete-account`). Families badge stays **No**.
- [ ] C8. **Content rating (IARC):** no change expected. Re-submit only if Play asks.

**App Store Connect**
- [ ] C9. **Age rating:** today 13+ (override set 16 Dec). Apple's ratings describe content, not audience. Apple lets you pick a rating higher than the calculated one. Options: (a) **18+ override**, which matches the terms and lets parental controls keep children out, but shows the app as having mature content; (b) keep 13+ and rely on the terms. ~~Default: (a), unless T5 says otherwise.~~ **[T5] decided: (a), and it is not optional.** Apple says that if the app's EULA has a minimum age above the calculated rating, "you must override to a rating that adheres to the requirements". Option (b) would break that rule. **Made for Kids / Kids category: No.**
- [ ] C10. **App Privacy → Other Data → Other Data Types:** take out birth month and year, the age time and the guardian time. Put in **education level and the "Other" text** (the points ledger stays in this row). Linked to the user: Yes. Tracking: No.
- [ ] C11. **App Review notes** for the build in review (1.0 (16)): "Gradely Reviewer is for adults 18+. This build may still show a birth month/year step; the server no longer reads or stores it. The next update removes the step." Or swap in the next build if one is ready.

**AdMob console**
- [ ] C12. App-level max ad content rating and child-directed setting match D2 (not child-directed; ~~G on Android, T on iPhone, or G on both per OQ3~~ **[T5]** G for both Reviewer apps, so the console and the code agree). If the console has only one setting for the whole AdMob account, leave it: the app's own G limit is what counts, and the teacher app shares that account.
- [ ] C13. **Check that gambling, dating, sexual content and alcohol are blocked** for both Reviewer apps. The privacy page promises this, and it lives only in the console.

**Store text and marketing** (copywriter / marketing-strategist)
- [ ] C14. `gradely-assets/reviewer/store-listing/google-play.md` lines 20, 45, 51 and `app-store.md` lines 22, 33, 58, 64 still say "ages 11 and up", "a parent or guardian must agree", "if you are under 18, ask a parent…" and "if you are under 13, the ad is marked as made for children". Rewrite them for parents and reviewees before the listings change. **[T5]** Apple keeps "For Kids" and "For Children" for its Kids category, so do not use those words in the name, subtitle, screenshots or description. "For parents who review with their children" is fine.
- [ ] C15. `docs/specs/reviewer-video-ads-brief.md` end-card line "For ages 11 and up…" and its 13–17 targeting plan: retire it. No paid Reviewer ads may target under-18s.
- [ ] C16. Update `play-target-audience-and-data-safety.md` and `app-privacy.md` in gradely-assets after you submit, so the notes match the stores.

---

## 7. Issues found

| # | Severity | Issue | Fix | Owner |
| :- | :- | :- | :- | :- |
| I1 | High | Education level and its free-text "Other" (`users.education_level`, `education_level_other`) are stored on the server but are **not declared** in Play Data safety or Apple App Privacy (grep of gradely-assets, 21 Dec). The forms are inaccurate today, apart from this change | C6 and C10 above | Ed (store forms) |
| I2 | Medium | The privacy page promises blocked ad categories that exist only in the AdMob console | C13 before release | Ed |
| I3 | Medium | Store listing texts and the video-ads brief still describe an 11+ app with child ads | C14, C15 | copywriter, marketing-strategist |
| I4 | Medium | Exam names go to the server. A parent may type a child's full name into one | P10 asks parents to keep children's full names out of exam names and screenshots. No code change | — |
| I5 | Low | "Who we are" said "team"; Ed works alone | P2 | frontend-react (T8) |
| I6 | Low | ~~The ad sentence depends on OQ3~~ **[T5]** decided: G on both | P5 final text; T6 sets iPhone to G | mobile-react-native (T6) |
| I7 **[T5]** | Medium | Onboarding "First, who's reviewing?" invites a parent to save the child's name on our server, and people they send points to would see it | New heading in §9.3 | mobile-react-native (T6) |
| I8 **[T5]** | Medium | Play still lists children in the audience while the new build stops child-safe ads (§6 intro) | C1 before the Android OTA | Ed |
| I9 **[T5]** | Medium | Education level may be sensitive personal information (RA 10173 Sec. 3(l)(2) lists "education"), which needs consent specific to the purpose (Sec. 13(a)). Already live, not caused by this change | §9 point 1, wording for the level step | Ed decides, then T6 or a later task |

---

## 8. Answers to the copywriter's "Needs legal check" (T4 view; T5 decides)

1. **"If your child studies on your phone, the account is yours"** (FAQ, landing FAQ): consistent with P10 and T3, and with OQ5's default (one adult per account, no child profiles). Keep.
2. **"…including what your child does on your phone"** (FAQ "What am I responsible for?"): T3 now carries the same idea ("You supervise that use and are responsible for it, including the points spent and the ads watched"). Keep the FAQ line only if T5 keeps the T3 sentence. If T5 narrows T3, narrow the FAQ to match.
3. **Ed's sign-up sentence** as the confirmation: T5 Q-L1.
4. **Cutting the landing under-18 buying line:** no replacement needed. Under-18s may not hold accounts, and T3 says how a parent can ask a store about a refund.

**[T5] decisions:** 1 approved as written. 2 narrowed: the old words covered anything a child does on the phone, not just on the account; new string in §9.3. 3 approved word for word (§9 Q-L1). 4 approved: cut it, no replacement.

---

## 9. For the lawyer (T5)

Q-L1 to Q-L4 are in the spec. Points from this draft that need a legal view:

1. **Q-L1, confirmation only, no tick, no stored acceptance.** Default: the line plus the terms clause (T2, T3) are enough, with `created_at` as the record. Also: does removing birth data (age may be sensitive personal information under RA 10173 Sec. 3(l)(1), not verified this session) lower the DPA risk enough that no privacy impact assessment update is needed beyond this text?
2. **Q-L2, elementary templates against an 18+ listing.** Play checks marketing for appeal to children (source below). Is "18+, store text and art aimed at parents" enough while Grade 1–3 practice sets exist?
3. **Q-L3, ad rating T on iPhone** while a child may watch beside the parent (P5 gives a G-only version).
4. **Parent responsible for a child's use** (T3 third paragraph): enforceable and fair under the Consumer Act? Too broad?
5. **Closing a minor's account** (P10, T3): points are lost, and deletion is final. Should the terms promise anything more than pointing the parent to the store's refund? (Civil Code: a minor's contract may be voidable.)
6. **Child data on the parent's phone:** we never receive it, except an exam name. Is P10's request to the parent enough, or does the NPC's children's-data guidance still reach a service "accessible to minors"? The 23 Sep 2026 NPC advisory is reported but its text was not verified.
7. **Deleting at a guardian's request** (D1): what to ask the parent for.
8. **Apple age rating** (C9): 18+ override, or keep 13+?
9. **No company identity on the pages** (Ed's rule): still flagged against DPA Sec. 16 and NPC transparency guidance; unchanged by this spec.
10. **Pre-wipe backups** (≤14 days of birth data): default no extra line; the existing backup retention line covers it.

### T5 answers (senior-lawyer, 21 Dec 2026)

**Short answer.** Release can go ahead with the changes marked above. Ed's sign-up line is approved word for word. The main risk left is that the app now relies on a statement nobody checks, while it carries Grade 1–3 practice sets. That is a business risk Ed can accept if he ticks Google's minor restriction (C3) and sets Apple to 18+ (C9). It is not a reason to stop.

"PH lawyer" below means a lawyer licensed in the Philippines. Law read in short excerpts on lawphil.net, not in full, unless a line says otherwise.

#### 9.1 Spec questions

**Q-L1. Is the one-line confirmation enough? Yes, with limits.** Risk: **Medium**, accepted by Ed's decision 3. Confidence: high that it forms a contract with an adult; low that it would satisfy the NPC as an age check.

- *Contract.* Acceptance can be given electronically (RA 8792 Sec. 16(1)), and take-it-or-leave-it terms bind like other contracts (*Pilipino Telephone Corp. v. Tecson*, G.R. No. 156966, 7 May 2004). The terms are linked beside the button, and tapping it is a clear act.
- *What it does not do.* It does not make a minor's contract safe. An unemancipated minor cannot give consent (Civil Code Art. 1327); the contract is voidable (Art. 1390), and the adult side cannot use the minority to escape (Art. 1397). In *Braganza v. De Villa Abrille*, G.R. No. L-12471, 13 Apr 1959, silence about age did not bind the minors. A line that says "I am 18" is stronger than silence, but an unticked line is weaker than a signed statement of age.
- *Privacy.* The line is not the legal basis for using account data. That basis is the contract (RA 10173 Sec. 12). "Agree to the Privacy Policy" is harmless, but it is not specific consent to anything.
- *Best argument against us.* On 23–24 Sep 2026 the NPC called on online services that minors can reach to use age assurance (press report read; NPC page would not open). Three months later this app removes its age step and adds Grade 1–3 sets.
- *Answer.* The app now collects less, no birth data at all; children's content stays on the phone; the stores do the age control (C3, C9); and under-18 accounts are deleted.
- *Record.* `created_at` is enough to show when. It does not show which words the person saw. Keep the release tag and the dated page versions in git; no new field is needed.
- *Condition.* The line must be readable without scrolling past the Create account and Google/Apple buttons at normal text size, with both links visibly links.
- *PH lawyer to confirm:* is a confirmation with no tick acceptable to the NPC for a service minors can reach?

**Q-L2. Grade 1–3 sets under an 18+ listing. Keep 18+.** Risk: **Medium**. Confidence: medium.

- *Rule.* Google makes its own review of the declared audience and looks at images and words in the app that could be seen as targeting children (Play Families policy page). It may reject a listing with "youthful animation or young characters". Apple wants honest ratings (Guideline 2.3.6) and reserves "For Kids" wording (2.3.8).
- *Best argument against us.* A seven-year-old answers the Grade 1 exam, whoever owns the phone. That makes a child an actual user.
- *Answer.* The adult makes the account, picks the sets, spends the points and holds the phone. Being 18+ is true of the account holder, and the listing says openly that parents review with children.
- *Options.* (a) **Recommended:** keep 18+, address parents everywhere, no child art, C3 on. (b) Same, but take out Grades 1–3: lowest risk, loses content. (c) Families listing: brings back an age screen and child-safe ads, and undoes this project.
- *Switch from (a) if* Google rejects the audience, or support emails show children holding accounts.
- *PH lawyer to confirm:* nothing here. This is store policy, decided by Google and Apple.

**Q-L3 (also P5 and OQ3). G on both platforms.** Risk of keeping T: **Low to Medium**. Confidence: high.

- T is not unlawful for an 18+ app. But Google describes T as "suitable for teen and older audiences", including "scary imagery", and G as "suitable for all audiences, including families and children".
- We tell parents to study with their children on this phone. G is one constant, gives one simple sentence, and removes the argument.
- *Against:* iPhone may get fewer ads and earn less. No fill figures exist yet, so Ed can go back to T if iPhone ads dry up. If he does, change P5 first.

**Q-L4. T4's text: approved with the changes marked in §2 to §4.**

#### 9.2 Points 1 to 10

1. **Confirmation, and the impact assessment.** Confirmation: see Q-L1. Risk: **Medium**. Age is sensitive personal information (RA 10173 Sec. 3(l)(1), now read), so removing birth data lowers the risk. Still write a one-page impact note before release (legal-compliance): a law-firm summary of NPC Advisory 2024-03 says services "likely to be accessed by children" need a child impact assessment. The advisory itself: not verified. Separately, Sec. 3(l)(2) lists "education". Whether "Elementary" or "Board exam" on an account counts is arguable. Cheapest fix, on the level step: `We save this to your account to show you the right question templates. By picking one, you agree to that.` *PH lawyer:* is a chosen education level sensitive personal information?
2. **Elementary sets.** See Q-L2. Risk: **Medium**.
3. **Ad rating.** See Q-L3: G on both.
4. **Parent responsible for the child's use.** Enforceable as narrowed. Risk: **Low**. Parties may set their own terms within law and public policy (Civil Code Art. 1306), and parents already answer for damage done by minor children living with them (Civil Code Art. 2180; Family Code Art. 221). Those two articles cover harm to others, not app points, so our clause rests on the contract. The Consumer Act bars taking advantage of a buyer (RA 7394 Art. 52); making an adult answer for points spent on their own account does not. *PH lawyer:* none.
5. **Closing a minor's account.** Do not delete first when points were bought. Risk: **Medium** before the fix, **Low** after. If the contract is annulled, both sides give back what they received (Civil Code Art. 1398), and the minor returns only what benefited them (Art. 1399). The time limit is four years and starts only when the minority ends (Art. 1391). "Points are lost" cannot override that, and our delete erases the purchase record. Fixed in T3 with the 14-day wait. *PH lawyer:* is 14 days fair, and may we keep the bare receipt number for a claim?
6. **Child data on the parent's phone.** T4 said we receive only an exam name. There are five ways in (§1). Risk: **Medium**, **Low** once P10 and the new onboarding heading ship. The NPC guidance probably does reach this app, because it covers services children are likely to use (same law-firm summary; not verified at source). Asking the parent to keep the child's name out, and storing nothing else about the child, is a fair answer at this size. *PH lawyer:* does Advisory 2024-03 require a child-friendly notice when only the parent has an account?
7. **Deleting at a guardian's request.** First write to the account's email, then ask for one document only if needed. Risk: **Low**. A birth certificate showing the parent, with other details covered, is a sensible example: a search summary says the NPC's 2024 complaint rules accept it as proof for a parent and want a court order for a guardian (not verified, and those rules are for complaints). Act within 30 working days (law-firm summary of NPC Advisory 2021-01). Delete the document after checking. *PH lawyer:* which document is enough?
8. **Apple age rating.** 18+ override, required by Apple's own rule. Risk of staying at 13+: **High** for App Review, no PH law issue. See C9.
9. **No owner identity on the pages.** Ed's decision; this change does not make it worse and T8 is not blocked. My view is plain: risk **High** that it does not comply, with modest consequences at this size. RA 10173 Sec. 16(b)(6) requires "the identity and contact details of the personal information controller or its representative", and "Gradely Reviewer's owner" is not an identity. RA 11967 Sec. 23(f)(1) tells an e-retailer to publish its name, address, a phone number and an email on its homepage; fines start at ₱5,000 (Sec. 29(e); the printed text of the first tier is garbled). *Best answer for Ed:* points are sold inside Google Play and the App Store, so he may be an "online merchant" (Sec. 4(j)) and not an "e-retailer" (Sec. 4(f)). That does not answer the privacy rule. *Smallest lawful step, if Ed wants it:* `Gradely Reviewer’s owner is the developer named on its page in Google Play and the App Store.` It adds no name or registration to our pages. It helps, but may not be enough. *PH lawyer:* does that line satisfy Sec. 16(b)(6), and does Sec. 23(f) apply to an app that sells only through the stores?
10. **Old backups.** No extra line. Risk: **Low**. The data is testers' data, it rotates out within 14 days, and the existing backup line already says so. Do not copy a pre-wipe backup anywhere else. *PH lawyer:* none.

#### 9.3 Sign-up line and strings for T6

The sign-up line is final, word for word as Ed wrote it. These override the copy file where they differ:

| Where | Final string |
| :- | :- |
| `SignUpAgeNote.tsx`, under Create account | By signing up, you confirm you're 18 or older and agree to the Terms and Privacy Policy. (no change) |
| `LegalNote.tsx`, Log in tab | By continuing, you confirm you're 18 or older and agree to the Terms and Privacy Policy. (no change; also covers accounts the owner makes) |
| FAQ "What am I responsible for?", second sentence | **Changed:** `You are responsible for what happens under your account, including when your child uses it.` |
| FAQ "What leaves my phone?", Earn-on extra, last sentence | **Changed:** `The ads are not based on your interests. They are for you to watch, not your child.` |
| `OnboardingWhoStep.tsx:18`, heading (and the comment on line 12) | **Changed:** `First, what is your name?` replaces "First, who's reviewing?" |
| `adRequestConfiguration.ts` | **Changed:** iPhone max rating `G`, same as Android. AC16's test follows |

All other legal-marked strings in the copy file are approved as written.

#### 9.4 Quick list for the PH lawyer

1. Is an 18+ confirmation with no tick and no stored record acceptable for a service minors can reach? (Q-L1)
2. Is a chosen education level "sensitive personal information"? (point 1)
3. Is the 14-day wait before deleting a minor's account fair, and may the receipt number be kept for a claim? (point 5)
4. Is a child-friendly privacy notice needed when only the parent has an account? (point 6)
5. Which document should a parent or guardian show? (point 7)
6. Does the page need the owner's name, and does RA 11967 Sec. 23(f) apply to store-only sales? (point 9)

#### 9.5 Not verified

- NPC site pages and PDFs (Advisory 2024-03, the Sep 2026 public advisory, Circular 2023-04): privacy.gov.ph returned "forbidden". Read through law-firm or press summaries only.
- NPC Advisory 2021-01: the PDF would not open as text; summary only.
- The rules implementing RA 11967, and any later amendment of the laws cited here: not checked.
- Whether iPhone ads fill at a G rating: no data.

---

## Sources (checked 21 Dec 2026)

- Google Play, target audience and content (18+ only option, "restrict minors" checkbox, unintentional appeal through listing art, Families requirement when children are in the audience): https://support.google.com/googleplay/android-developer/answer/9867159
- Apple, age ratings values and definitions (4+, 9+, 13+, 16+, 18+; content-based): https://developer.apple.com/help/app-store-connect/reference/age-ratings
- Apple, updated age ratings (questionnaire; a higher rating than calculated may be chosen, from the search summary): https://developer.apple.com/news/?id=ks775ehf
- NPC Advisory 2024-03, Child-Oriented Transparency, FAQ (search summary only, PDF not opened): https://privacy.gov.ph/wp-content/uploads/2024/12/FAQs-Advisory-on-Guidelines-on-Child-Oriented-Transparency.pdf
- NPC children's-data advisory, 23 Sep 2026 (secondary report only, text not verified): https://digitalpolicyalert.org/event/43940-national-privacy-commission-adopted-advisory-on-processing-of-childrens-personal-data
- Play Data safety ("Other info" type): https://support.google.com/googleplay/android-developer/answer/10787469 (relied on from the 16 Dec sheet, not re-checked today)

**[T5] Added, all opened 21 Dec 2026 and read in excerpts:**

- RA 10173 (Data Privacy Act), Secs. 3(l), 12, 13(a), 16(b): https://lawphil.net/statutes/repacts/ra2012/ra_10173_2012.html
- RA 386 (Civil Code), Arts. 1306, 1327, 1390, 1391, 1397, 1398, 1399, 2180: https://lawphil.net/statutes/repacts/ra1949/ra_386_1949.html
- RA 6809 (majority at 18): https://lawphil.net/statutes/repacts/ra1989/ra_6809_1989.html
- Family Code (EO 209), Art. 221: https://lawphil.net/executive/execord/eo1987/eo_209_1987.html
- RA 8792 (E-Commerce Act), Sec. 16: https://lawphil.net/statutes/repacts/ra2000/ra_8792_2000.html
- RA 11967 (Internet Transactions Act), Secs. 4, 23(f), 29(e): https://lawphil.net/statutes/repacts/ra2023/ra_11967_2023.html
- RA 7394 (Consumer Act), Art. 52: https://lawphil.net/statutes/repacts/ra1992/ra_7394_1992.html
- *Braganza v. De Villa Abrille*, G.R. No. L-12471: https://lawphil.net/judjuris/juri1959/apr1959/gr_l-12471_1959.html
- *Pilipino Telephone Corp. v. Tecson*, G.R. No. 156966: https://chanrobles.com/scdecisions/jurisprudence2004/may2004/gr_156966_2004.php
- Apple, set an app age rating (must override when the EULA's minimum age is higher): https://developer.apple.com/help/app-store-connect/manage-app-information/set-an-app-age-rating
- Apple, App Review Guidelines 2.3.6, 2.3.8: https://developer.apple.com/app-store/review/guidelines/
- Google Play Families policy (own review of the audience, ads to children): https://support.google.com/googleplay/android-developer/answer/9893335
- AdMob, digital content labels (G, T): https://support.google.com/admob/answer/10478094
- Secondary: Gorriceta law firm on NPC Advisory 2024-03: https://gorricetalaw.com/philippines-the-npcs-advisory-on-child-oriented-transparency/
- Secondary: Manila Times, 24 Sep 2026, on the NPC's call to platforms: https://www.manilatimes.net/2026/09/24/business/sunday-business-it/npc-calls-on-digital-platforms-to-protect-child-users/2431808
- Secondary: Conventus Law on NPC Advisory 2021-01 (30 working days): https://conventuslaw.com/?p=69471
