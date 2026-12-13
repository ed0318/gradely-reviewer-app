> Prepared with AI assistance on 2026-12-13. Not financial, tax or investment advice. Verify rates with the official source before release.

# Gradely Reviewer: ad points economics (recommendation)

Status: RECOMMENDATION, waiting for Ed's approval (table in section 1). Owner: finance-specialist. Date: 13 Dec 2026.
No product code changed. The build spec `reviewer-admob-earn.md` (same folder) takes its server config values from section 1, once Ed approves them.

**Inputs read:**
- `gradely-reviewer-app/CLAUDE.md` (Points section).
- `docs/specs/reviewer-points-themes.md`: Finance rules, D1–D16, Welcome points.
- `docs/specs/reviewer-refund-clawback.md`: D3 negative balances, the ledger table, account deletion.
- reviewer-api: `config/points.php`, `database/seeders/ProductSeeder.php`, `ProductResource`.
- gradely-api: `RewardPointService` (the ad token and SSV pattern).
- `gradely-app/docs/finance/rules.md` and `docs/specs/reward-credits-economics.md` (eCPM, FX, fill).

**Ed's goals (13 Dec):**
- Help reviewees who can't afford packs earn points by watching rewarded ads. Not for profit; break-even-ish is fine.
- Hard requirements:
  - at most **10 ads per rolling 12 hours** per user;
  - a **bonus for 100 ads within 5 days**.

**Coordinator input (13 Dec):**
- Ed set AdMob's maximum ad content rating to **T** and blocked these categories: gambling, social casino, dating, sexual, alcohol, politics and sensationalism.
- Per the coordinator, AdMob's console estimates that T cuts 18–41% of impressions and revenue compared with MA. This document applies that cut (section 3.3).

---

## 1. Table for Ed to approve

| Item | Recommended | Server setting (reviewer-api `config/points.php`, `ads` block) |
| :- | :- | :- |
| Points per ad | **2 units = 0.5 point = 2 exam items** per server-verified ad | `units_per_ad = 2` |
| Cap | **10 ads per rolling 12 hours**, per account. One slot opens 12 h after each ad was credited | `ads_per_window = 10`, `window_hours = 12` (rolling) |
| Bonus rule | Option A (Ed's): **100 credited ads within any rolling 120 hours (5 days)**. An ad counts toward one bonus only. Repeats with no limit. Missing a slot doesn't reset anything: ads older than 5 days just stop counting | `bonus_ads = 100`, `bonus_window_hours = 120` |
| Bonus units | **40 units = 10 points** (= +20% on those 100 ads; the same as the welcome bonus; one 40-item exam) | `bonus_units = 40` |
| Ceiling | At most **600 ads + 6 bonuses = 1,440 units = 360 points per 30 days**. That is below the ₱249 pack (375 points), so one top pack beats a whole month of ads | derived |
| Sendable? | **Never.** `ad_reward` and `ad_bonus` rows leave `sendable_units` unchanged (AdMob policy) | — |

What a user gets from ads alone:
- 20 ads a day = 40 exam items a day.
- 100 ads (one bonus run, about an hour of ads) = 200 units + 40 bonus = 60 points. The ₱49 pack is 50 points.

---

## 2. Facts this rests on

| Fact | Value | Where |
| :- | :- | :- |
| Units | 1 point = 4 units; 1 exam item = 1 unit | app CLAUDE.md, `UNITS_PER_EXAM_ITEM` |
| Packs (points, price, net after 12% VAT and 15% store fee) | 50 / ₱49 / ₱37.19 · 120 / ₱99 / ₱75.13 · 200 / ₱149 / ₱113.08 · 375 / ₱249 / ₱188.97 | `ProductSeeder.php:24-27`; reviewer-points-themes.md Finance rules |
| Net per point | ₱0.7438 (50 pack) down to ₱0.5039 (375 pack) | 3,719 ÷ 50; 18,897 ÷ 375 |
| Net per unit (exam item) | 18.595 c (50 pack) down to 12.598 c (375 pack) | net ÷ (points × 4) |
| Welcome bonus | 40 units (10 points), once, not sendable | `config/points.php` `welcome_bonus_units` |
| Sending | Only bought points; whole points; ≤ 1,000 per send; 5 sends and 1,000 points per Manila day; off in production until the clawback release gate | `config/points.php` `transfers` |
| Spend order | Exams spend non-sendable points first (ad, bonus, welcome, received), then bought | reviewer-points-themes.md D3 |
| Exams | Use every question in the topic, up to 100 items (fixed item count, 10 Dec). A 50-question topic costs 50 units every time it is taken | reviewer-points-themes.md "Fixed item count" |
| Cost to serve a point | ₱0: exams run on the phone. Only fixed cost: the reviewer-api server, US$12 a month (≈ ₱720 at an assumed ₱60/US$) | reviewer-points-themes.md Finance rules; server-sizing memory |

---

## 3. Points per ad

### 3.1 The options (cap fixed at 10 per rolling 12 h = 20 a day = 600 per 30 days)

Bonus scaled to +20% of 100 ads in every row. All values are integers; points = units ÷ 4.

| Units per ad | Points shown | Items per day (max) | 100 ads earn | Points per 30 days, no bonus | Points per 30 days, with 6 bonuses | Compared with the ₱249 pack (375 pts) |
| :- | :- | :- | :- | :- | :- | :- |
| 1 | 0.25 | 20 | 100 u = 25 pts | 150 | 180 | 48% |
| **2** | **0.5** | **40** | **200 u = 50 pts** | **300** | **360** | **96%** |
| 3 | 0.75 | 60 | 300 u = 75 pts | 450 | 540 | 144%: ads beat the top pack |
| 4 (old D2) | 1 | 80 | 400 u = 100 pts | 600 | 720 | 192%: packs make little sense |

### 3.2 Why 2 units

- **Meaningful.** Exams take the whole topic.
  - With 1 unit per ad, a 50-question topic exam needs 50 ads (2.5 days of maxed ads), and a 100-item exam needs 5 days.
  - With 2 units: 25 ads (one and a half 12 h windows) and 50 ads (2.5 days).
  - So 40 items a day is a real daily review set.
- **Packs still make sense.**
  - A month of maxed ads is about 5–6 hours of ads (600 ads × 30–35 s, estimated) and still gives fewer points (360) than one ₱249 pack (375). The ₱49 pack (50 points) equals 100 ads, about an hour.
  - Packs also give no ads, no cap, everything at once, and the only sendable points.
- **The old D2 must change.**
  - D2 was 4 units, 7 ads per fixed window (`reviewer-points-themes.md:232`, `:737`).
  - At 4 units and Ed's new cap of 20 a day, ads would give 600–720 points a month, almost twice the top pack.
- **Displayed amounts stay exact.** 2 units shows as "0.5 point" (singular rule in `describePoints`), and sums of halves never round.

### 3.3 Ad revenue against the points given

**Revenue per completed view (net to publisher; AdMob eCPM is already the publisher's share):**
- Formula: `per view (₱) = eCPM_USD × FX ÷ 1000`, blended 80% Android / 20% iOS. Assumptions are listed below.
- Rating cut: `after = before × (100 − h) ÷ 100`, with h = 18 or 41 (AdMob console estimate for T against MA, per the coordinator; not public, see section 8).
- Rounding: per-view values are shown to 4 decimal places, half-up. Monthly sums use the exact value and round half-up to the centavo once.

| ₱ per completed view | Low | Base | High |
| :- | :- | :- | :- |
| Before (benchmarks, rating not stated) | 0.0660 | 0.1153 | 0.1740 |
| After T rating, −18% | 0.0541 | 0.0945 | 0.1427 |
| After T rating, −41% | 0.0389 | **0.0680** | 0.1027 |

**Planning case:**
- Use **base −18% to base −41% = ₱0.0680–₱0.0945 per ad**.
- Two things probably push toward the low end:
  - The ads are non-personalized (D12). This is a guess; NPA usually pays less.
  - The blocked categories. The −18–41% estimate only covers the rating.

**What a maxed user brings (600 ads, 360 points a month, 2 units per ad):**

| Per maxed user per 30 days | Low −41% | Base −41% | Base −18% | Base, no cut | High, no cut |
| :- | :- | :- | :- | :- | :- |
| Ad income | ₱23.36 | **₱40.82** | **₱56.73** | ₱69.18 | ₱104.40 |
| Income per point given (vs pack net ₱0.50–₱0.74) | ₱0.06 | ₱0.11 | ₱0.16 | ₱0.19 | ₱0.29 |
| Ads a month to pay the server (₱720) | 18,490 | 10,585 | 7,616 | 6,245 | 4,138 |
| Users at the cap needed to cover the server | 31 | 18 | 13 | 11 | 7 |

**Do ads lose money?**
- **In cash, no, at any setting.** Every credited ad brings ₱0.04–₱0.17, and the points it gives cost nothing to serve. The SSV callback and the ledger row cost nothing that can be measured on the existing server.
- **The only "loss" is a pack sale that didn't happen.**
  - Worst case: a user who would otherwise buy the ₱249 pack every month (net ₱188.97) switches to maxed ads.
  - Per such user per month, Ed is down **₱132.24 (base −18%) to ₱148.15 (base −41%)**, and ₱165.61 at low −41%.
  - For the target user, who would never buy, nothing is displaced and every ad is a gain.
- **Against packs, no whole-unit setting reaches break-even after the T cut.** Matching the best pack's net per item (12.598 c) would need 0.54–0.75 units per ad. So "break-even-ish" holds in cash, not against pack value. That fits Ed's "not for profit" goal.
- **Watch after 30 days:**
  - the share of paying users who also max out ads;
  - fill and eCPM by platform;
  - pack sales before and after Earn is turned on.
  - If pack sales fall noticeably, lower `units_per_ad` to 1 (a server setting, no app release).

**Assumptions (guesses are marked):**
- eCPM base: Android US$1.63, iOS US$3.09 (Appodeal, Sep 2024). No newer Philippines figure was found on 13 Dec.
- Low and high (US$1.00/1.50 and US$2.50/4.50) are guesses carried over from `reward-credits-economics.md`.
- FX ₱60/US$ is a guess; check it at payout.
- The 80/20 platform mix is a guess.
- Ad length of 30–35 s is the app's own "about 30 seconds".
- Fill rate (50–90%) changes how often an ad is available, not what a shown ad pays.

---

## 4. The 100-ads-in-5-days bonus

### 4.1 Can a user reach it?

- The rolling cap means ad n+10 can be credited no earlier than 12 h after ad n.
- So the 100th ad comes ≥ 108 h after the 10th, and 100 ads fit in 120 h only when:
  - every sitting is full (10 ads, no ad missed, no fill gap that can't be retried in time); and
  - sittings fall about 12 h apart, with **less than 12 h of total lateness across all 10 sittings**. Lateness carries forward, because no sitting can come earlier than 12 h after the one before.
- What that looks like:
  - 07:00 and 19:00 every day for 5 days works (B1).
  - Sittings 13 h apart still work (B6).
  - Sittings 14 h apart never do (B7).
  - A 07:00 + 21:00 routine also never does: the 21:00 ads block the next morning until 09:00, so it yields 10 ads a day after day 1 (C7).
- **Verdict:** possible for a committed user who keeps a strict 12-hour rhythm. Brittle for everyone else. Keep it as Ed's option A and measure who reaches it.

### 4.2 Rolling or fixed window

**Rolling 120 hours** (recommended):
- The count is "credited ads in the last 120 h since your last bonus". A bonus is granted the moment it reaches 100.
- It matches the rolling cap and has no calendar boundary.
- It is the more forgiving choice. A missed sitting never resets anything: the oldest ads simply age out, and the bonus arrives after the next 10 full sittings in a row.

**Anchored alternative** ("5 days from your first ad"):
- After a miss, the user waits for the anchored challenge to expire before a new one can start.
- In the B3 schedule, the bonus would arrive Wed 23 Dec 19:06 instead of Mon 21 Dec 07:06: 60 h later.

**The UX cost of rolling:** the progress number can go down as old ads pass 5 days. Show it honestly, for example "64 of 100 in the last 5 days". ui-ux-designer and copywriter own this; see section 7.

### 4.3 Size, repeats, missed slots

- **Size: 40 units (10 points).**
  - That is +20% on the 200 units those 100 ads earned, the same as the welcome bonus, and a 40-item exam.
  - Bigger is possible, but every 40 extra bonus units add 60 points a month at the ceiling, which takes ads past the 375-point top pack.
- **Repeats: yes, with no limit.** Each bonus needs 100 new ads credited after the ad that triggered the previous bonus. The cap itself limits this to 6 per 30 days (C6).
- **Missed slot:** no penalty and no reset. Progress counts only ads in the last 120 h, so the next bonus is 10 full sittings in a row away.
- **Disclosure (required).** AdMob policy says that when users must "watch a fixed number of Rewarded Ads to obtain a reward", the details "must be clearly disclosed". The Earn screen must state the rule ("Watch 100 ads within 5 days to get 10 bonus points") before the user starts. copywriter writes it; legal-compliance confirms.

### 4.4 Alternatives if few users reach option A

All are server settings. The monthly ceiling never goes above 375 points.

| Option | Rule | Bonus | Ceiling per 30 days | What it forgives |
| :- | :- | :- | :- | :- |
| **A (Ed's, recommended for launch)** | 100 ads in rolling 120 h | 40 u | 1,440 u = 360 pts | ~12 h of total lateness; no missed ad |
| B | 100 ads in rolling 168 h (7 days) | 40 u | 1,440 u = 360 pts (the same 6 bonuses at most) | 4 of 14 sittings can be missed (B9). A steady 10 a day still doesn't qualify (B10) |
| C | 70 ads in rolling 120 h | 28 u (7 pts, still +20%) | 1,200 + 8 × 28 = 1,424 u = 356 pts | 3 of 10 sittings can be missed |

**Recommendation:**
- Launch with A, as Ed asked.
- After 30 days, look at how many users reach 90–99 ads in 120 h without a bonus. If that group is large, switch to B. B keeps Ed's "100 ads" and costs nothing extra at the ceiling.

---

## 5. Calculation rules (server; integer units; server clock only)

Notation: `now` = the server's clock (UTC), stored in UTC. Asia/Manila (UTC+8, no daylight saving) is used for display only. All windows are durations, so a timezone never changes a count.

1. **What counts.**
   - Only `ad_reward` ledger rows count toward the cap and the bonus. Each row is written from a verified AdMob SSV callback: signature valid, Reviewer `ad_unit`, unique `transaction_id`, `custom_data` = an unexpired, unused one-time token.
   - These never count: a token being issued, the app saying "earned", a closed-early ad, a no-fill, admin adjustments, the welcome bonus, `ad_bonus` rows.
2. **Credit time.**
   - It is the server's time when the verified callback is processed (the row's `created_at`).
   - It is never the phone's clock, and never AdMob's `timestamp` parameter (that is logged only).
   - AdMob retries a callback up to 5 times at 1 s intervals; the unique `transaction_id` makes a retry a no-op.
3. **Units.** Each row stores `units = units_per_ad` as it was at credit time. AdMob's `reward_amount` is ignored. A later change to the setting never rewrites old rows.
4. **Cap.**
   - `used = count(ad_reward where created_at > now − 12 h)`. The window is half-open: an ad exactly 12 h old no longer counts.
   - `ads_left = 10 − used`.
   - When `ads_left = 0`, `next_slot_at` = (the oldest counted row's `created_at`) + 12 h.
   - "All 10 back" = (the newest counted row) + 12 h.
5. **Slot reservation (new; differs from gradely-app).**
   - `POST /points/ads/tokens` issues a token only if `used + live_tokens < 10`. `live_tokens` = tokens not used and not yet expired.
   - This means an ad a user is allowed to start is always paid. AdMob: "Publishers must deliver the promised reward(s)".
   - gradely-api (`RewardPointService.php:85-87`) does not reserve; it refuses at credit time. Ported as is, a second device or a fast double tap could produce an 11th ad that was watched but not paid.
   - The credit step still checks the cap again under `lockForUpdate` on the user row. If that ever trips, answer 200, credit 0 and log an error.
6. **Bonus.**
   - In the same database transaction as each `ad_reward` row: `anchor` = the id of the `ad_reward` row that triggered the user's last `ad_bonus` (none → 0), and `count = ad_reward rows with id > anchor and created_at > now − 120 h`.
   - If `count ≥ 100`, write one `ad_bonus` row of `bonus_units`. Its `idempotency_key` is a v5 UUID of the triggering row's id, and it stores that id as its anchor.
   - Rows can only be appended (never deleted except with the account), so `count` never exceeds 100 at the moment it is checked.
7. **Ledger effect** (added to the clawback spec's table):

   | type | units | balance | sendable |
   | :- | :- | :- | :- |
   | `ad_reward` | + `units_per_ad` | b + U | s (unchanged) |
   | `ad_bonus` | + `bonus_units` | b + U | s (unchanged) |

   Both are allowed while the balance is below zero (they pay the debt down, as the welcome bonus does).
8. **Rounding.** None. Every amount is an integer number of units, and points display as units ÷ 4 (".0, .25, .5, .75"). Peso estimates in this document round half-up to the centavo once, at the end.

---

## 6. Edge cases

| Case | Rule |
| :- | :- |
| Timezone or phone clock | Cap and bonus use the server's `now` and row times. The app shows server-supplied `next_slot_at` and bonus progress in Asia/Manila and never computes them from the phone's clock (as in gradely-app). Date changes, New Year and Feb 29 don't matter (C8, B11, B12) |
| Two devices, one account | The cap and bonus are per account. Reservation (rule 5) stops an unpaid 11th ad |
| Store refund of a pack | The `refund` and `transfer_clawback` amounts come from the pack and its sources only. **No `ad_reward` or `ad_bonus` row is ever reversed, and ad points are never clawed back.** Because the balance is one number, a refund can still leave the balance below zero once bought points were spent (L1) |
| Below zero | Ads still play and still credit (+2 each), the cap and bonus still count, and sendable stays 0. Ad points pay the debt down. **Decision for Ed** (default yes): keeping ad points out of the debt would need a third bucket, which isn't worth it |
| Spending | Exams take ad and bonus points before bought ones (the existing rule), so bought points stay sendable as long as possible |
| Sending | Ad and bonus points are never sendable or transferable. They can't be converted to anything that leaves the account |
| Account deletion | Hard delete, as Ed decided on 12 Dec: `ad_reward` and `ad_bonus` rows, tokens and bonus progress all go. A callback that arrives later finds no token: 200, no credit, info log. A re-made account starts at 0 for both cap and bonus (plus the welcome 40). That resets the cap, but every extra ad still pays Ed, so the risk is only the existing welcome-bonus farming |
| Late callback | Credited at arrival time if the token is still valid. Token TTL ≥ ad length + AdMob's retries (keep gradely-app's TTL) |
| Settings change mid-run | Old rows keep their units. A lower `bonus_ads` takes effect at the next credited ad. Turning ads off freezes progress, which then ages out |
| Store review or tests | Test credits only on local or testing servers (gradely-api's `allowsTestCredit` pattern). Production never credits an unverified ad |

---

## 7. Disclosure and follow-ups (owners)

- **Earn screen must show:**
  - "+0.5 point per ad";
  - "10 ads per 12 hours; each slot comes back 12 hours after you used it";
  - the bonus rule (100 ads within 5 days → +10 points) with progress;
  - "Points from ads can't be sent".
- **copywriter:** the "round" copy assumes fixed windows and is wrong under a rolling cap. Affected lines: `src/features/points/earnView.ts:38,42,47` and `src/features/points/components/AdExplainerBody.tsx:23` ("A new round starts every 12 hours").
- **ui-ux-designer:** design the bonus progress, including the count going down.
- **legal-compliance:** confirm the disclosure; check D12, which says G-rated ads (`docs/specs/reviewer-points-themes.md:748`) while Ed set T. Confirm T fits a 13+ Play audience and a mixed-age App Store rating.
- **backend-laravel:** rules 1–7, the `ads` config block, `ad_bonus` type, slot reservation.
- **tech-lead:** after Ed approves, mark D2 and Finance rules lines 213 and 232 of `reviewer-points-themes.md` as superseded by this document.

---

## 8. Test vectors (computed independently: integer `node` scripts and a rolling-window simulator, never the code under test)

All times are Asia/Manila. A "sitting" = 10 ads 40 s apart (start, +0:40, …, +6:00). Settings: 2 units per ad, cap 10 per rolling 12 h, bonus 40 units at 100 ads in rolling 120 h.

**Economics (E)**

| # | Input | Expected |
| :- | :- | :- |
| E1 | 0 ads | 0 units, 0 points, ₱0.00 |
| E2 | 1 ad (smallest) | 2 units = "0.5 point"; income 1,153 hundredths of a centavo = 11.53 c, shown ₱0.12 (half-up) before the cut |
| E3 | 20 ads (one day at the cap) | 40 units = 10 points = 40 items |
| E4 | 100 ads + bonus | 200 + 40 = 240 units = 60 points |
| E5 | 30 days at the cap | 600 ads + 6 bonuses = 1,200 + 240 = 1,440 units = 360 points < 1,500 units (the 375 pack) |
| E6 | Income at the cap, base before the cut | 600 × 1,153 = 691,800 hundredths of a centavo = 6,918 c = ₱69.18 |
| E7 | Same, base −18% | 600 × 945.46 = 567,276 hundredths = 5,672.76 c → **₱56.73** |
| E8 | Same, base −41% | 600 × 680.27 = 408,162 hundredths = 4,081.62 c → **₱40.82** |
| E9 | Server cover, base −41% | ceil(720,000 c ÷ 6.8027 c) = **10,585 ads** |
| E10 | Displacement, ₱249 buyer at base −18% | 18,897 − 5,673 = 13,224 c = ₱132.24 |
| F1 | **Float trap** | Summing 0.1153 six hundred times in JS floats gives 69.17999999999975, not 69.18. Integer: 691,800 hundredths of a centavo, exact. Never sum peso estimates as floats |

**Cap (C)**

| # | Ads credited / attempted | Expected |
| :- | :- | :- |
| C1 | None in the last 12 h | `ads_left 10` |
| C2 | Sitting Mon 14 Dec 08:00:00–08:06:00; ask at 19:59:59 | `ads_left 0`, `next_slot_at` Mon 20:00:00; an ad then is refused (10 credited, 1 refused) |
| C3 | Same; ad at 20:00:00 exactly | Credited (the 08:00:00 ad is exactly 12 h old and drops out): 11 credited, 22 units |
| C4 | Same; ask at 20:06:00 | `ads_left 10` (the 08:06:00 ad drops out at 20:06:00) |
| C5 | 15 callbacks in 10 min | 10 credited (20 units), 5 refused. With reservation, tokens 11–15 get 429 `window_cap` and no ad is shown |
| C6 | 07:00 + 19:00 sittings for 30 days (720 h) | 600 credited, 6 bonuses, 1,440 units = 360 points. Most in any 24 h: 20 |
| C7 | 07:00 + 21:00 routine for 5 days | 60 credited (40 refused or blocked), no bonus: each morning is blocked until 09:00 by the 21:00 ads |
| C8 | Sitting Thu 31 Dec 23:00; ask Fri 1 Jan 2027 07:00 | `ads_left 0`, `next_slot_at` 1 Jan 11:00 (a date change never resets) |
| C9 | `ads_left 1`, two devices ask for a token | First 201, second 429 `window_cap` |
| C10 | AdMob retries one callback 5 times | 1 row, 2 units (unique `transaction_id`) |

**Bonus (B)**

| # | Schedule (from Mon 14 Dec 2026) | Expected |
| :- | :- | :- |
| B1 | 07:00 + 19:00 sittings, 5 days | Bonus at **Fri 18 Dec 19:06:00** (span 108 h 6 min); 240 units = 60 points |
| B2 | Same, one ad missing in one sitting | 99 ads, no bonus, 198 units = 49.5 points |
| B3 | Same, Wed 16 Dec 07:00 sitting missed, continued | Bonus at **Mon 21 Dec 07:06:00** (60 h later than B1); 170 ads → 380 units = 95 points |
| B4 | B1 then keep going for 10 days | Bonuses Fri 18 Dec 19:06 and **Wed 23 Dec 19:06**; 200 ads → 480 units = 120 points |
| B5 | 9 sittings as B1, the last ends with the 100th ad at exactly first ad + 120 h (Sat 19 Dec 07:00:00) | **No bonus** (the first ad is outside the half-open window); 200 units |
| B5b | Same, 100th ad at Sat 06:59:59 | Bonus at 06:59:59; 240 units |
| B6 | Sittings 13 h apart from Mon 07:00 | Bonus at Sat 19 Dec 04:06:00 (span 117 h 6 min) |
| B7 | Sittings 14 h apart, 20 sittings | 200 ads, **never** a bonus (at most 90 in any 120 h) |
| B8 | Bonus progress after B1's bonus | 0; the 100 ads that paid it never count again |
| B9 | Option B (168 h): 10 of 14 sittings | Bonus at Sun 20 Dec 19:06:00 |
| B10 | Option B: one sitting a day (10 a day), 10 days | No bonus (at most 70 in 168 h) |
| B11 | B1 starting Mon 28 Dec 2026 | Bonus at Fri 1 Jan 2027 19:06:00 |
| B12 | B1 starting Sat 26 Feb 2028 (leap year) | Bonus at Wed 1 Mar 2028 19:06:00 |

**Ledger (L)**

| # | Steps | Expected balance / sendable (units) |
| :- | :- | :- |
| L1 | B1 (240 ad + bonus) → buy 50-pt pack (+200) → exam 300 items | 140 / 140 (240 ad first, then 60 bought) |
| L1b | → refund of that pack (U_P 200, nothing sent) | −60 / 0. No ad row is reversed |
| L1c | → 1 ad | −58 / 0 (ads pay the debt) |
| L2 | 200 / 200 bought + 10 ads | 220 / 200; max send floor(200 ÷ 4) = 50 points |
| L3 | Account deleted, then a late SSV for its token | No row; 200; info log |

---

## 9. Rules set by providers

| Rule | Value | Source | Checked |
| :- | :- | :- | :- |
| Rewarded rewards non-transferable; must deliver promised reward; fixed-count ad bundles must be clearly disclosed | Policy | [AdMob Help 7313578](https://support.google.com/admob/answer/7313578?hl=en) | 2026-12-13 |
| SSV parameters (`timestamp`, `transaction_id`, `custom_data`, `reward_amount`); up to 5 retries at 1 s | — | [AdMob SSV (Android)](https://developers.google.com/admob/android/ssv) | 2026-12-13 |
| eCPM = publisher earnings per 1,000 impressions (net) | — | [AdMob Help 3016008](https://support.google.com/admob/answer/3016008?hl=en) | 2026-12-05 (gradely-app rules.md) |
| PH rewarded eCPM: Android US$1.63, iOS US$3.09 (Appodeal, Sep 2024 data; dated benchmark) | Benchmark | [Moonetix](https://moonetix.com/academy/monetization/highest-cpm-countries) | 2026-12-13 |
| Max ad content rating T allows G/PG/T and blocks MA; AdMob shows an impact estimate from the last 30 days, not a forecast | — | [AdMob Help 7562142](https://support.google.com/admob/answer/7562142?hl=en) | 2026-12-13 |
| T against MA impact: −18% to −41% | Console estimate for Ed's account; **not public, unverified by me** | Coordinator, 13 Dec | 2026-12-13 |
| Store fees and VAT behind pack net | 15% / 12% | `gradely-app/docs/finance/rules.md` | 2026-12-05 |

There is no `docs/finance/rules.md` for Reviewer yet. The eCPM and store rows live in gradely-app's copy. Re-check them before Earn goes live.

---

## 10. Open questions (each with a default)

1. Points per ad. Default: **2 units**. Alternative: 1 unit if pack sales drop after launch.
2. Bonus option. Default: **A** (100 in rolling 120 h, 40 units, repeats). Switch to B after 30 days if many users reach 90–99 ads without a bonus.
3. Ad points pay down a below-zero balance. Default: **yes**.
4. Slot reservation at token issue (differs from gradely-app). Default: **yes**.
5. The T rating replaces D12's "G". Default: keep T if legal-compliance confirms it fits the 13+ audience.

## Progress log
- [finance-specialist] ad points economics: recommendation, rules and test vectors written (13 Dec); T-rating haircut applied

## Decisions (Ed, 13 Dec 2026) — FINAL, supersede any default above
- Points per ad: **2 units (0.5 point)** — `units_per_ad = 2`.
- Cap: **10 server-verified ads per rolling 12 hours** per account (slot returns 12 h after it was used).
- Bonus: **100 server-verified ads within any rolling 5 days (120 h) → 20 units (5 points)**; repeatable; each ad counts toward one bonus only; a missed slot resets nothing.
- Build approved: 3 new reviewer-api tables, no phone-database change; AdMob SDK in the next production store build; ads OFF on the server until Ed switches them on. No commit/push/deploy until Ed asks.
- Audience 16+; AdMob max ad content rating T (account-wide); gambling/dating/sexual/alcohol categories blocked.
