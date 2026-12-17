> Draft prepared with AI assistance on 18 December 2026. Not legal advice. Have a lawyer licensed in the Philippines review it before publishing.

# Gradely Reviewer: store privacy forms after the education level (Phase C)

Last updated: 18 December 2026. Owner: legal-compliance. Task: T-C4b follow-up.
Source of truth for the wording: `gradely-landing/lib/reviewerLegalContent.ts` (policy updated 18/12/2026).
Full background: `reviewer-terms-no-refund-and-level-reset-drafts.md` §C2, §C3.

## What is new on the server
- `users.education_level`: `elementary | high_school | college | board_exam | other`. Required at onboarding (no Skip).
- `users.education_level_other`: free text, up to 60 characters, only with `other`. Optional.
- Ledger type `education_level_change`: type and amount only. It does not store which levels.
- Not new: templates and daily quotes are bundled in the app, and the quote history stays on the phone. None of these is collected. There is no free practice (Ed 18 Dec): an exam from a template costs points like any other exam, so its name and number of items reach the existing points ledger row (App activity → Other actions). No form change.

## Google Play Data safety
No new data type. Add the level to the **existing** row:

| Category → type | Collected | Shared | Ephemeral | Required? | Purposes |
|---|---|---|---|---|---|
| Personal info → **Other info** (birth month and year and when given; guardian-agreement time for 11 and 12; legacy age tick; **education level and the Other text**) | Yes | No | No | Required | App functionality, Account management, Fraud prevention, security, and compliance (unchanged) |

- The level change ledger row is already covered by App activity → Other actions. No change.
- Do not tick Analytics: Reviewer Admin does not count users per level (checked: no admin resource reads `education_level`). Tick it only if that changes.
- Purposes are unchanged, so the form needs no new answers. Open it, check the row, and Save **before** the reviewer-api deploy that adds the column. Update the row description in `gradely-assets/reviewer/store-listing/play-target-audience-and-data-safety.md` §3.
- Families: the level is not sent to AdMob or RevenueCat. Keep a test that it never appears in ad request options.

## App Store App Privacy
No new type. Add the level to the existing row:

| Category → type | Purposes | Linked to the user | Tracking |
|---|---|---|---|
| Other Data → **Other Data Types** (add education level and the Other text to the description) | App Functionality (unchanged) | Yes | No |

- Purposes are unchanged, so App Store Connect answers stay the same and no build is needed for the label. Update row 15's description in `gradely-assets/reviewer/store-listing/app-privacy.md`.
- At the next iOS store build, the `app.json` privacy manifest should list Other Data Types → App Functionality (already flagged out of date, app-privacy.md flag 5).

## Not form questions, but check before release
- The privacy policy URL stays the same. The new text ships with or after the API deploy and the app release that carries Phase C, never before.
- Store listing text: do not name LET or any agency until T-C4 signs off "LET practice" wording.

## Sources (checked 18 December 2026)
- Play Data safety form guidance: https://support.google.com/googleplay/android-developer/answer/10787469
- Apple App Privacy details: https://developer.apple.com/app-store/app-privacy-details/
- Play Families policy (ads and children's data): https://support.google.com/googleplay/android-developer/answer/9893335
