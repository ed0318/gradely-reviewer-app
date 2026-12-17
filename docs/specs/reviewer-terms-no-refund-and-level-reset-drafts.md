> Draft prepared with AI assistance on 18 December 2026. Not legal advice. Have a lawyer licensed in the Philippines review it before publishing.

# Gradely Reviewer: "purchases are final", paid level reset, and education level (draft wording)

Last updated: 18 December 2026. Owner: legal-compliance. Tasks: T-C4b (education level disclosures) plus Ed's two requests from 18 Dec (no-refund rule, paid level reset).
Context spec: `reviewer-daily-verse-and-exam-extras.md` D-C3.
**Nothing live was edited.** The live text is in `gradely-landing/lib/reviewerLegalContent.ts` (rendered by `app/reviewer/terms/page.tsx` and `app/reviewer/privacy/page.tsx`) and in the app at `src/features/faq/faqEntries.ts` and `src/features/points/refundWords.ts`. Every draft below names where it goes.

---

## 0. What Ed can and can't promise (plain answer)

**He can say:**
- Bought points are final. We don't take them back or give money back because someone changed their mind, stopped using the app, or used fewer points than planned. DTI says a seller may refuse a change-of-mind return.
- Refunds go through Google Play or the App Store, under their rules. On iPhone, Apple decides every refund and developers can't issue one. On Android, Google decides requests made in the first 48 hours. After that, Google sends the buyer to the developer, and the developer may refund "according to their policies and applicable laws".
- When a store refunds a pack, the app takes its points back, including from people the buyer sent points to, and a balance can go below zero. This is already disclosed, and it matches Apple 3.1.1: gifts "may only be refunded to the original purchaser".
- Spent points (on exams or on a level change) are used up and not given back.
- The 50-point level reset is final once confirmed, as long as the price, the erase and "no refund" are shown before the user confirms. The spec already plans for this.

**He can't say:**
- "No refunds, ever", "no refunds under any circumstances", or anything like DTI's banned "No return, no exchange". DTI calls that a deceptive practice under RA 7394 where the product is defective. For points, "defective" means points paid for that never arrived, a double charge, or points taken by our mistake. The buyer keeps a right to a fix or refund there (RA 7394, and RA 11967 Sec. 20).
- That we will block or overrule a store refund. The stores decide on their own, and Google can also make a developer refund (Play DDA 3.8 and 8.2).
- That a minor's purchase can never be undone. Under the Civil Code, a minor's contract is voidable, and parents can ask the stores for refunds. This is for the lawyer (item L3).
- "Your data is gone forever" after a reset, if a backup made earlier can still restore it (see B, note 2).

---

## A. "Purchases are final" (Terms)

### A1. Replace the Terms section "Refunds and points that were sent"
Where: `reviewerLegalContent.ts` → `REVIEWER_TERMS`, section `h: "Refunds and points that were sent"`. The new heading and the first four bullets replace the current first bullet, "Refunds of points you buy are decided by Google Play or the App Store … We do not give refunds ourselves." All the other current bullets (clawback, sent points, deleted buyer) **stay word for word** and follow them.

**Heading:** Purchases are final, refunds, and points that were sent

- When you buy points, the sale is final. We do not take back points you bought, or give money back, because you changed your mind, stopped using the app, or used fewer points than you planned.
- This does not take away a refund that Google Play or the App Store gives you under its own rules, or a right the law gives you. Ask the store where you paid. Apple decides every App Store refund. Google decides requests made within 48 hours of buying. After that, Google may send you to us: write to support@gradely.ph.
- If something goes wrong on our side, write to us. Examples: points you paid for never arrive, you are charged twice for one pack, or we take points by mistake. We will add the missing points or correct the mistake. If that does not put it right, we will refund you where the store lets us, or help you ask the store for a refund.
- Points you spend on exams, or on changing your education level, are used up and are not given back.
- *(current bullets kept unchanged)* When a store refunds a points pack, we take that pack's points back in full … / If you sent points from that pack … / Points sent to you are yours … / If the buyer deleted their account …
- *(new, last)* Nothing in this section takes away a right you have under Philippine law, including the Consumer Act.

### A2. Terms summary line
Where: `REVIEWER_TERMS_SUMMARY`, 4th item (keep `caution: true`).
> Bought points are final. Refunds come only from Google Play or the App Store, or where the law requires one. If a store refunds a pack, we take its points back, also from anyone you sent them to. A balance can go below zero, but it is never money you owe.

### A3. Buy screen line (so the user sees the rule before paying; copywriter to polish)
Where: `app/points/buy.tsx`, beside the existing "Points are not real money" line, before the pay button. It is an OTA (JS only).
> Bought points are final. Refunds are decided by Google Play or the App Store.

### A4. In-app FAQ (`src/features/faq/faqEntries.ts`)
New entry, placed before "What happens if a store refunds my points?":
- **Q:** Can I get a refund for points I bought?
- **A:** Bought points are final, so we don't refund them if you change your mind. Google Play or the App Store decides refunds under its own rules, so ask the store where you paid. If points you paid for never arrived, or you were charged twice, write to us and we will fix it.

The existing answer "Google Play or the App Store decides refunds, not us. …" stays as it is. It is consistent.

---

## B. Paid reset when the education level changes

### B1. Terms: add to "Points and what they pay for" (list "Exams are paid with points", or a new item after it)
> Changing your education level after setup costs points too. See "Changing your education level".

Summary line 2 (`REVIEWER_TERMS_SUMMARY`):
> No subscription. Topics and flashcards are free. Exams cost 0.25 points per item. Changing your education level after setup costs 50 points and resets the app.

### B2. Terms: new section, after "Points and what they pay for"
**Heading:** Changing your education level

- When you set up the app, you choose your education level: Elementary, High School, College, Board exam / Licensure, or Other. It decides which ready-made topics you see first. Other shows all of them. Choosing your level the first time is free and erases nothing.
- **Changing it later resets the app on that phone.** Before you confirm, the app shows what will happen, the price and your balance after. You confirm twice.
  - **The price** is the number of points the app shows before you confirm (50 points now). If we change it, the app shows the new price before you confirm. The points are taken like an exam's: points that can't be sent go first.
  - **It erases from that phone:** your topics and questions, your exams and their results, Progress and Weak spots, flashcard marks, and exam reminders. *[CHECK note 1: the study log and streak]*
  - **It keeps:** your account, your points and points history, your profile photo, your settings, and backups already saved on your phone, Google Drive or iCloud Drive.
  - **Back up first** if you want to keep your topics. The app offers this before you confirm. *[CHECK note 2]* A backup made before the change can still be restored later.
- Once you confirm, the change cannot be undone. **The points are not refunded, and we cannot bring back what was erased**, because we never have a copy of your topics. Going back to your old level is another reset at the same price.
- It needs an internet connection. We take the points first, and then the app erases. If the app closes partway, it finishes the erase the next time it opens, without charging you again.
- Choosing the level you already have changes nothing and costs nothing.
- If you were charged but your level did not change, or you were charged twice, write to us and we will put the points back.

### B3. In-app confirm (plain draft for the copywriter)
Step 1 sheet:
> **Change your level?** This resets the app on this phone. Your topics, questions, exams and progress will be erased. It costs 50 points, and you can't get the points or the erased data back. Back up first to keep your topics.
> Balance after: {X} points. · [Back up first] · [Continue] · [Cancel]

Step 2: "Type RESET to change your level." (or the app's existing destructive-confirm pattern, as the spec says).

Points history row (`education_level_change`): **"Education level changed · 50 points"**. It should not name the levels (see C, minimization).

### B notes (must be settled before publishing B2)
1. **The erase list must match the code.** `eraseLocalDataAndPhotos` (`src/features/account/session.ts:125`) also deletes the `profile` row and `notices`. It resets the low-points alert, clears the Drive/iCloud links and the backup schedule (`localData.ts:60–76`), forgets the backup key, and deletes the whole `study/` folder, which holds study settings (exam date, daily goal, streak switch, reminder) as well as the study log and flashcards (`studyFiles.ts`). The spec says settings are **kept**, so the reset needs its own narrower erase. Otherwise "It keeps: your settings" is false. The study **log/streak** is not on either of the spec's lists. Default in the draft: it counts as "progress" and is erased. Tell legal if that changes.
2. **Restoring an old backup after a reset:** nothing in the spec blocks it, and the backup key must survive the reset for "Back up first" to mean anything. Default: allow it, which the draft says. If Ed wants a reset to block restoring older backups, drop that sentence and say so plainly in B3.

---

## C. Education level on the server account (T-C4b)

### C1. Privacy policy lines
Where: `REVIEWER_POLICY` in `reviewerLegalContent.ts`.

**"What we collect" → "On your account:"** new item after the city item:
> Your education level: Elementary, High School, College, Board exam / Licensure, or Other. You choose it when you set up the app. If you'd rather not say, choose Other.

**New short section after "Your city or municipality":** heading **"Your education level"**
> We use your education level to show the ready-made topics for your level first, to bring it back when you sign in on a new phone, and to charge the points when you change it. It is saved on your account, and a copy is kept on your phone so the app works offline. Nobody else sees it: not other users, not schools, and not advertisers. We never send it to Google's ad service or to RevenueCat. When you change it, your points history shows "Education level changed" with the points, but not which levels.
*[If Reviewer Admin will count users per level, add: "and to count users per level, as numbers only." Then also tick Analytics in C2 and C3.]*

**Summary line 1** (`REVIEWER_PRIVACY_SUMMARY`): "…Our server keeps your account: sign-in, name, User ID, city, birth month and year, **education level**, and points…"

**"When we look at your account"** list, city line: "Your city or municipality, with its province and region, **your education level**, your birth month and year, …"

**Retention** item: "Account data, including your city, **education level**, birth month and year, purchases and points history: until you delete your account." (The hard delete covers the `users` column, per the spec.)

**Delete-account page and FAQ** (deletion lists): add "education level" next to "city" in `REVIEWER_DELETE_ACCOUNT` (around line 819) and in the FAQ "Can I delete my account?" answer.

### C2. Google Play Data safety (exact entries)
Play has no "education" type. The level goes in the **existing** row, so no new box is ticked.

| Category → type | Collected | Shared | Processed ephemerally | Required or optional | Purposes |
|---|---|---|---|---|---|
| Personal info → **Other info** (now: birth month and year + time given; guardian-agreement time for 11–12; legacy age tick; **education level**) | Yes | No | No | **Required** (the setup step can't be skipped; "Other" is still an answer) | App functionality, Account management, Fraud prevention, security, and compliance (unchanged). **Add Analytics only** if Admin counts users per level. |

- Nothing else changes: the points ledger row for the reset is already under App activity → Other actions.
- If the purposes stay the same, the Play form needs no edit. Still, open it, check the row and Save, and update the description in `gradely-assets/reviewer/store-listing/play-target-audience-and-data-safety.md` §3.
- **Do the form before the API deploy that adds the column**, so the form is never behind the live app.

### C3. App Store privacy label (exact entries)
No new type. The level goes in the existing row 15.

| Category → type | Purposes | Linked to the user | Used for tracking |
|---|---|---|---|
| Other Data → **Other Data Types** (add `users.education_level` to the description) | App Functionality (unchanged). **Add Analytics only** if Admin counts users per level. | Yes | No |

- If the purposes stay the same, ASC's answers don't change, and no build is needed. Update row 15's description in `gradely-assets/reviewer/store-listing/app-privacy.md`.
- At the next iOS store build, the `app.json` privacy manifest should list Other Data Types → App Functionality. It is already out of date (app-privacy.md flag 5).

### C4. Under-13 and sensitive-data flags
- **Possibly sensitive personal information.** RA 10173 Sec. 3(l)(2) lists information about an individual's "health, education, genetic or sexual life" as sensitive (secondary source; the official text was not reachable this session). Whether a self-chosen study level is "education" in that sense is a lawyer question. If it is, Sec. 13 allows it mainly with **consent**, and the "contract" basis is not available. So:
  - Keep "Other" as an honest "rather not say" answer that still shows everything. Then the required step doesn't force anyone to disclose.
  - Add one plain line on the setup step, e.g. "We save this to your account so it comes back on a new phone." This follows NPC Advisory 2024-03 (child-oriented transparency).
- **Ages 11–12:** the account rests on a guardian **tick** that isn't verified. Lawyer item 1 (16 Dec) already asks whether that is enough for birth month and year. The same question now covers the education level, and possibly sensitive data makes it weightier.
- **Never in ad requests.** The level must not reach AdMob (keywords, content URL) or RevenueCat attributes. The existing allow-list test in `adRequestOptions` protects the ad requests. Add a test that the level never appears there.
- **The paid reset and children** (store and consumer-fairness risk): an 11-year-old who moves from Elementary to High School next June must pay 50 points and lose their data just to see their new level's topics. When points are short, the spec shows Earn / Buy. Play Families bans manipulative purchase tactics, and a forced paid wipe on a normal school-year change could be read that way. See issue 2 for options.

---

## D. Issues found

| # | Severity | Issue | Fix | Owner |
|---|---|---|---|---|
| 1 | High | The reset reuses the hand-over erase, which also wipes the profile row, notices, settings, cloud links, the backup schedule, the backup key and study settings. That contradicts the spec's "kept" list and would make B2 untrue. | A dedicated `eraseStudyDataForLevelReset` that erases only the B2 list. Test that profile, settings, cloud links, backup key and backups survive. | mobile-react-native (T-C5) |
| 2 | Medium | Paid reset on a normal grade change (children, fairness, Families). | Ed chooses: (a) keep it as is (drafts cover it), (b) the first change each school year is free, or (c) a level change refilters only, with no erase or charge. Whatever he picks, under-13 shortfall screens keep the existing parent screen before Buy. | Ed → tech-lead |
| 3 | Medium | The live Terms line "We do not give refunds ourselves" is too absolute: law, DDA 8.2 and fault cases. | Replace it with A1. | Ed (publish) → landing |
| 4 | Medium | "Final" is not shown at the point of sale. | A3 line on Buy (OTA). | copywriter → mobile-react-native |
| 5 | Medium | Spec conflicts: line 431 says `PATCH /me` accepts the level, but line 444 says it doesn't. Line 434 says the step is required, but line 456 ("ask once at top of Templates, never blocks") and acceptance line 532 ("optional step with Skip") say otherwise. The Data safety "Required" answer depends on this. | One rule in the spec. The drafts assume required, POST only. | tech-lead |
| 6 | Medium | Terms "What Gradely Reviewer is" says "It has no question bank and comes with no exam questions". Phase C templates make this false. | Rewrite it under T-C4 before Phase C ships, e.g. "It comes with ready-made practice topics written by Gradely, and you can write or import your own. They are practice questions, not actual exam or board exam questions." | legal-compliance (T-C4) |
| 7 | Low | The ledger row could store the old and new level. | Store only the type and amount. If levels are stored, disclose it in C1. | backend-laravel (T-C1b) |
| 8 | Low | Apple's CONSUMPTION_REQUEST (optional "consumption info" for refund decisions) would send usage data to Apple. | Don't turn on RevenueCat's automatic refund handling without a privacy update. | Ed |

---

## E. Placeholders
- `[LAST UPDATED DATE]` on both pages when published (the current constants say 16/12/2026).
- No business facts needed. Ed's 30 Oct rule (no registration details) is kept, but see lawyer item L5.

## F. For the lawyer (Philippines)
- **L1:** Is A1's "final, except store refunds, the law, and our faults" enforceable against a consumer under RA 7394, RA 11967 and the DTI rule on "no return, no exchange"? Is shutdown with 30 days' notice and no refund of unused bought points acceptable?
- **L2:** Is a self-chosen education level "education" under RA 10173 Sec. 3(l)(2)? If so, what lawful basis applies, and does the tick-only guardian agreement cover ages 11–12?
- **L3:** Minors' purchases are voidable under Civil Code Arts. 1390 and 1399. Does "final" need a carve-out for minors beyond the existing "a parent or guardian can ask the store" line?
- **L4:** Is a 50-point paid reset that erases data a fair term for minors, given the two-step disclosure? Is "no refund of the points or the data" enforceable once confirmed?
- **L5:** RA 11967 Sec. 23(f)(1) requires e-retailers to post their business name, address, phone and email. Does that apply to a solo developer selling points through the stores, given Ed's choice to leave registration details out?

## Sources (all checked 18 December 2026)
- Google Play refund policy (48 h; after that, the developer decides "according to their policies and applicable laws"): https://support.google.com/googleplay/answer/15574908
- Google Play Developer Distribution Agreement §3.8, §4.7, §8.1, §8.2: https://play.google/developer-distribution-agreement.html
- Apple Media Services Terms (Philippines), "All Transactions are final", remedy for failed delivery: https://www.apple.com/legal/internet-services/itunes/ph/terms.html
- Apple App Review Guidelines 3.1.1 (credits must not expire; gifts refunded only to the purchaser): https://developer.apple.com/app-store/review/guidelines/
- Apple refund notifications (REFUND, CONSUMPTION_REQUEST): https://developer.apple.com/documentation/storekit/handling-refund-notifications
- DTI Fair Trade Enforcement Bureau, "No return, no exchange" not allowed; change of mind excluded: https://fairtrade.dti.gov.ph/faq/is-no-return-no-exchange-policy-allowed/
- RA 11967 Internet Transactions Act, Secs. 4(g), 20, 23 (text): https://lawphil.net/statutes/repacts/ra2023/ra_11967_2023.html
- RA 10173 Sec. 3(l) list (secondary; official text at https://www.privacy.gov.ph/data-privacy-act/ was not fetched): https://www.respicio.ph/bar/2025/mercantile-and-taxation-laws/other-special-laws-and-rules/ra-no10173-or-the-data-privacy-act/personal-vs-sensitive-personal-information
- NPC Advisory 2024-03, Guidelines on Child-Oriented Transparency: https://privacy.gov.ph/wp-content/uploads/2024/12/Advisory-2024.12.17-Guidelines-on-Child-Oriented-Transparency-w-SGD.pdf
- NPC advisory on children's personal data, 23 Sep 2026 (summary only): https://digitalpolicyalert.org/change/21595-advisory-on-processing-of-childrens-personal-data
- Civil Code Arts. 1327, 1390, 1399 on minors (secondary): https://www.respicio.ph/bar/2025/civil-law/obligations-and-contracts/contracts/defective-contracts/voidable-contracts
- Play Data safety and Families, Apple App Privacy: as cited in `gradely-assets/reviewer/store-listing/play-target-audience-and-data-safety.md` and `app-privacy.md` (checked 16 Dec 2026).

## Ed decision 18 Dec
- No free correction of a wrong level by email: every change costs 50 points, because the onboarding note and the confirm modal tell the user first. **For the lawyer:** confirm this is compatible with the RA 10173 right to correct personal data (the level is still correctable, at a disclosed price).
