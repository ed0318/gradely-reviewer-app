# Reviewer: Earn points (AdMob) device script

Production store build, real units (spec `docs/specs/reviewer-admob-earn.md`). Run on one iPhone and one Android phone.

**Before you start**
- Add both phones as AdMob **test devices** (AdMob → Settings → Test devices). Never tap inside a live ad.
- reviewer-api: ads on for the platform, `units_per_ad` 2, 10 per 12 h, bonus on. For step 6, use the test server with `POINTS_ADS_BONUS_ADS_REQUIRED=3`.
- Test accounts: **A** (new, PH), **B** (existing, has bought points).
- Set the phone's time zone to something other than Manila (for example Tokyo) for steps 3 and 4.

| # | Steps | Expected | iOS | Android |
| :- | :- | :- | :- | :- |
| 1 | Fresh install, sign in as B, open Points → Earn. Watch the network log or Charles. | No request to Google or `/points/ads/tokens` until you tap Watch an ad. The explainer shows first, with 5 steps including the bonus step. | | |
| 2 | Tap **Watch an ad** on the explainer, then watch the ad to the end and close it. | Footer reads "Bonus: N of 100 in the last 5 days" above the button before the ad. "Adding your points…", then "+0.5 points. You have X points." within about 8 s. History shows "Watched an ad". Send screen: the sendable amount is unchanged. | | |
| 3 | Close an ad early. Then turn on airplane mode and tap Watch. | "You closed the ad before the end, so no points this time." / "Ads need the internet. You are offline." with no points. | | |
| 4 | Watch until 0 of 10 are left. Note `next_slot_at` (server). Stay on Earn with the screen awake. | The button is replaced by "You have watched 10 ads. Your next ad is at H:MM PM." in **Manila** time, not the phone's zone. At that time plus about 1 s, the Watch button comes back by itself with no tap. The hub row shows "Next ad at H:MM PM". | | |
| 5 | While capped, open another screen and come back after the slot time. Then background the app across the slot time and return. | One status read on return; the button is back. Repeat with the phone clock set 1 h ahead: the server's ads left still decide, and the screen does not keep reloading. | | |
| 6 | Test server with the bonus target 3: watch 3 ads. | The 3rd ad shows "Galing! +0.5 points, and +5 points bonus for 3 ads. You have X points." History has a separate bonus row. Sendable is unchanged. | | |
| 7 | After an ad closes, tap **Report this ad**. Then repeat on a phone with no mail app or account set up. | A mail draft to support@gradely.ph with the subject "Report an ad in Gradely Reviewer" and Manila date and time. With no mail app: "No email app opened. You can write to support@gradely.ph instead." | | |
| 8 | **UMP, EEA**: a build or tester with UMP debug geography EEA and the test device hash, fresh install, account A. Tap Watch. Decline (Manage options → reject all, or close). | Google's form shows after the explainer and before any ad. On decline: "Ads need your OK first. Tap Watch an ad to see your choices again." (neutral, not red), with no ad and no point. Tap Watch again: the form shows again. Accept: the ad loads. | | |
| 9 | EEA (step 8 phone) → Settings. Then the same check on a PH phone. | The "Ad privacy choices" row shows only in the EEA and opens Google's form. There is no row on the PH phone. Change your choice, return to Earn, tap Watch: no crash, and the flow follows the new choice. | | |
| 10 | **Large text**: iOS Larger Text at maximum, Android font size and display size at maximum, on a small phone (about 5 inch, 360 dp). Open Earn, the explainer, Why?, the capped state and the bonus note. | The bonus line and the Watch button stay visible in the pinned footer without scrolling. Nothing is clipped. The Report link and Why? are at least 44 pt. | | |
| 11 | **Android back** with each sheet open: the explainer, Why ad points, the not-enough-points sheet (on Exam new), the question map (Take exam), and "One more thing" (sign-in). | Back closes only the sheet. The screen beneath stays, and no ad or sign-in starts. On "One more thing", back = Cancel (no account made). Back while an ad is loading: the ad is cancelled, the button is free again, and no point is added. | n/a | |
| 12 | **16+ sign-up**: on the Create account tab, tap Create account, Google and Apple with the box unticked. Then on the Log in tab, sign in with Google or Apple using a brand-new identity. | Unticked: "Tap the box to confirm you are 16 or older.", and no Google or Apple sheet opens. Log in with a new identity: "One more thing" shows. "I am 16 or older" finishes **without** a second Google or Apple sheet (iOS native Apple and Google). On Android Apple, it goes through Apple's page once more. An existing account is never asked. | | |
| 13 | VoiceOver and TalkBack on Earn. | The card reads as one label. The bonus block reads as one label. The Watch button says "Watch an ad to earn 0.5 points" ("zero point five points"). The checkbox is read as "I am 16 or older, checkbox, not checked". | | |
| 14 | Android release AAB: `aapt2 dump permissions`. iOS: check the privacy manifest. | No `AD_ID` permission. `NSPrivacyTracking` false, and no ATT prompt ever. | | |
| 15 | Server: `php artisan points:ads-report --hours=1` after the run. | Outcomes match what you did: credited, `window_cap` and no others unexpected. | | |

Record the build number, the OS version and any no-fill counts (fill is limited until the store listing is linked).
