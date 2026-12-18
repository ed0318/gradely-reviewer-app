# Reviewer music: UI/UX (T-B2, design half)

Status: DESIGN for Phase B (store build). Parent spec: `reviewer-daily-verse-and-exam-extras.md` (D-A10, D-B1..D-B7, "Ed's standing rules applied", Phase B criteria). Copy below is placeholder; copywriter writes the final words (T-B2, copy half).
Platforms: iOS and Android, identical except where stated. Mobile only.

## Rules this design follows

- Reviewer UI is identical to gradely-app: only components that already exist in `src/components` and the Settings feature are used, with the spacing, type and colour tokens they already use. **No new token. No new shared component.**
- Read for this design: `app/settings/index.tsx`, `app/settings/backup.tsx` (the pattern for a pushed Settings screen with a list), `SettingsSection`, `SettingsRows`, `SettingsSwitchRow`, `NotificationsSection` and `useVibrationSettingsRow`, `Sheet` and `QuestionMapSheet` (the pattern for a scrollable sheet), `TakeHeader`, `TakeExamSession`, `Row`, `Button`, `PrimaryPill`, `Note`, `Segmented`, `EditorDialog` + `Field`, `ConfirmDeleteModal`, `EmptyState`, `Bone`, `DeviceBackupRow`.
- Music never plays outside the exam screen (D-B2), so there is no mini-player on Home, Topics or any other screen.

### What is new, said plainly

| Item | New? | Why |
| :- | :- | :- |
| `MusicTrackRow` (feature component, `src/features/music/components/`) | **Yes, a feature composite, not a shared component** | A track row needs two separate controls: a switch (the whole row, like `SettingsSwitchRow`) and a Remove button. `SettingsSwitchRow` makes the whole row one switch, and a button nested inside it can't be reached by TalkBack or VoiceOver. So the row is two siblings: the same switch row as `SettingsSwitchRow` (same paddings, 52 min height, 14.5/12.5 type, Switch hidden from screen readers) and the same round rust delete button as `DeviceBackupRow` (34 drawn, 44 touch). No new look. |
| `MusicPlayerSheet` (take screen) and `BuiltInCreditsSheet` (Settings) | Feature components | Content inside the existing `Sheet`, built from `Row`, `Button`, `PrimaryPill`, `Note`. |
| `MusicSettingsScreen` pieces | Feature components | Composed from existing parts only. |
| Icon names in `Icon.tsx`'s map | Two more | `volumeHigh: 'volume-high'` (Sound on Next row) and `repeatOnce: 'repeat-once'` (Repeat one). `musicNote`, `skipPrevious`, `skipNext`, `pause`, `playArrow`, `repeat`, `shuffle`, `link`, `add`, `delete`, `wifi`, `info`, `warning`, `vibrate` already exist. `Icon.tsx` is already on the `check:ui` allow-list. |
| A toast | **Not added** | There is no shared toast, and `QuestionUndoToast` is built for the topic screen. See "Failures during an exam". |

Small changes to existing files, not new components:
- `TakeHeader.tsx`: one more icon button on the right (below).
- `Field` in `EditorDialog.tsx`: optional, add `'url'` to the `keyboardType` union so the Add link field gets the URL keyboard. If you would rather not touch it, the default keyboard works, because most people paste.
- `useVibrationSettingsRow.ts`: remove the Android-only guard when expo-haptics lands (the same row serves both platforms).

---

## 1. Flow

**Turn music on (once).** Settings → Music group (unfold) → Music row → Music screen → switch "Music during exams". 3 taps from Settings. The built-in piano is on by default, so the next exam already has music with no further setup.

**Add a song.** Music screen → "Add song" → the phone's file picker → pick one or more → back on the Music screen with the new rows and a confirmation line. 2 taps plus the picker.

**Add a link.** Music screen → "Add link" → dialog → paste → "Add link" → the row appears. 3 taps plus the paste.

**In an exam.** Music starts by itself when the exam opens. Tap the music-note button in the header → mini-player Sheet → control it or turn music off for this exam → Close or drag down.

**Where the user lands:**
- Success: they stay on the Music screen; the new row shows and a one-line confirmation is announced.
- Cancel: the dialog or picker closes; nothing changes.
- Error: inline in the dialog (link) or a note on the screen (picker, save). Never a dead end.

Entry points to Music: only Settings. The take screen's Sheet does not link out to Settings (leaving a running exam for another screen is risky; the library is managed outside the exam).

---

## 2. Settings: the entry

`app/settings/index.tsx`: one more group, **after "Study goals", before "Education level"** (an exam-time setting, so it sits with the other study settings). It follows `AppSection`, the existing one-row group that opens a screen.

```
SettingsSection  icon="musicNote"  title="Music"
                 summary: "Off"  |  "On · 4 songs turned on"
  row: icon musicNote · "Music during exams" · value "Off"/"On" · chevron → /settings/music
```

- The summary line shows state when the group is folded.
- No tour target and no badge.
- If the preferences are still loading, the group is not rendered (as `StudyGoalsSection` does).

### Next sound and haptics (placement)

Both live in **Settings › Notifications**, beside the Vibration row Ed already placed there (18 Dec). They are about each tap on Next, not about music, so they do **not** go on the Music screen.

Rows in order: All notifications, Daily inspiration, **Vibration**, **Sound on Next**, Low points alert, Alert me below, Exam reminders.

| Row | Component | Notes |
| :- | :- | :- |
| Vibration | existing `SettingsRows` switch row, icon `vibrate` | Phase B: shown on **both** platforms (was Android only). Same label and default (on). |
| Sound on Next (NEW row) | `SettingsRows` switch row, icon `volumeHigh` | Default **off** (D-A10). The hint says it follows the phone's silent mode. Always shown on both platforms. |

The group summary and everything else in Notifications stay unchanged.

---

## 3. Settings › Music (`app/settings/music.tsx`)

Purpose: choose whether music plays in exams, and manage the songs, links and built-in tracks.

Shell: `Screen` + `PushedScreenHeader` (`backLabel="Settings"`, eyebrow "DURING EXAMS", title "Music"), as `backup.tsx` does. Body: one `FlashList` (the project rule for lists that can pass 100 rows: up to 30 songs, 100 links and 3 built-ins). Content padding `space.gutter`, bottom 32. Scrolls on every phone; no horizontal scroll.

```
 < Settings
 DURING EXAMS
 Music
 +---------------------------------+  Card + SettingsRows
 | (n) Music during exams    [ o-] |  switch row, default off
 |-------------------------------- |
 | (x) Shuffle               [ o-] |  switch row, default off
 |-------------------------------- |
 | (r) Repeat                      |  row title; Segmented below:
 |     [ Off | All | One ]          |  default All
 +---------------------------------+
 [ + Add song ]  [ link Add link ]    Button primary | Button outline (row, flex 1 each)
 (i) Songs come from the Files app...  Note neutral
 (live region: confirmation / warning Note)
 YOUR SONGS AND LINKS            3    Eyebrow with count
 +---------------------------------+  track rows, ruled apart
 | (n) Study playlist 1  4.2 MB [o-]|(d)|  MusicTrackRow
 | (l) lofi.example.com  Link   [-o]|(d)|
 +---------------------------------+
 Songs are not in backups. Links need the internet.   (12 px muted text)
 BUILT-IN PIANO                  3
 +---------------------------------+
 | (n) Gymnopedie No. 1 Piano [-o] |  switch rows, no delete
 | (i) About the built-in tracks  >|  Row, opens credits Sheet
 +---------------------------------+
```

### Parts, top to bottom

1. **Playback card.** `Card` containing `SettingsRows` (so dividers and insets match the Settings groups).
   - "Music during exams": switch row, icon `musicNote`, default off. Hint: "Plays while you answer. Never on other screens."
   - "Shuffle": switch row, icon `shuffle`, default off.
   - "Repeat": a `Row`-style title with `Segmented` (`options` Off / All / One, `role` radio, `wrapAtLargeText`) under it, inside the same Card, with the same 18 pt horizontal padding. Default "All". The segmented control's label for screen readers is "Repeat".
   - The switches stay usable when Music is off, so people can set the playlist up first.
2. **Add buttons.** One row, two `Button`s with `flex: 1` and `gap` 10: "Add song" (`primary`, leading `add`) and "Add link" (`outline`, leading `link`). This is the screen's one primary action.
   - Add song busy (copying): `isBusy`, label "Adding…", both buttons inactive.
   - 30 songs reached: "Add song" is `isDisabled`, and a neutral `Note` says why (below). 100 links: the same for "Add link".
3. **Help note.** `Note` tone neutral, icon `info`, always shown. Placeholder: "Songs are copied into the app, up to 25 MB each, 30 at most. On iPhone they come from the Files app. Songs from Apple Music cannot be added." On Android the iPhone sentences are left out.
4. **Status slot.** Always mounted, `accessibilityLiveRegion="polite"` (the `EmptyStateWithAction` note-slot pattern; also `AccessibilityInfo.announceForAccessibility` on iOS, as `AnnouncedNote` does). Holds one `Note` at a time:
   - added: tone neutral, icon `check`. "Added 2 songs."
   - a file refused: tone warn, icon `warning`. One line per file, at most 3, then "and 2 more". "“big-mix” is over 25 MB, so it was not added."
   - a save failed: tone warn. "Could not save that change. Try again."
   - Each has a quiet action "OK" that clears it. A new action replaces it. Leaving the screen clears it.
5. **Playlist warnings** (both `Note` tone warn, only when they apply, above the list):
   - Music on and nothing turned on: "No songs are turned on, so nothing will play."
   - Offline and at least one link: tone neutral, icon `wifi`. "You are offline. Links need the internet. Songs on this phone and the built-in piano still play."
6. **YOUR SONGS AND LINKS.** `Eyebrow` with the count. Rows are `MusicTrackRow`s drawn as one card (first row top corners rounded, last row bottom corners rounded, a `Divider` between, the 1 px `color.line` border as `Card` has), because `Card` can't wrap rows of a virtualised list.
7. **Footnote** under the list: plain text, 12 px `color.inkMuted`. "Songs stay on this phone and are not saved in backups. Links need the internet."
8. **BUILT-IN PIANO.** `Eyebrow` with count 3, then a `Card`: three switch rows (no delete) and a last `Row` "About the built-in tracks" (icon `info`, chevron) that opens `BuiltInCreditsSheet`. This block is short and drawn in full as the footer.

### Track row (`MusicTrackRow`)

```
 [icon]  Title (1 line, 2 at large text)        [switch]   (d)
         Subtitle                                          44x44 touch
```

- Left part: one `Pressable`, role `switch`, the whole left area toggles, `checked` = on. Metrics copied from `SettingsSwitchRow` (min height 52, paddings 18/10, gap 12). The `Switch` is hidden from screen readers.
- Remove: a separate `Pressable` at the end, a 34 pt circle in `color.rustTint` with an `Icon delete` 17 in `color.rust`, `hitSlop` 5 (44 touch), exactly the delete in `DeviceBackupRow`. Not shown on built-in rows.
- Leading icon: song `musicNote`, link `link`, built-in `musicNote`. `color.inkMuted`, size 19.
- Title: the file name without extension, the last part of the link's path, or the built-in's title.
- Subtitle (12.5, `color.inkMuted` unless stated):

| Track | Subtitle |
| :- | :- |
| Song | "On this phone · 4.2 MB" |
| Link | "Link · needs internet" |
| Built-in | "Piano · 4 min" |
| Failed this session | "Can't play this one" in `color.rust` (words carry the meaning, not colour alone). The user can still turn it off or remove it. |
| Link while offline | "Link · offline" |

- "Can't play" marks live in memory for the app session. They clear on restart, so a one-off failure does not brand a song for ever. Nothing is added to the preferences file.

### Remove a song or link

`ConfirmDeleteModal` (the app's one delete confirmation): `confirmWord={null}`, `tone="danger"` (the delete look), `confirmLabel="Remove"`, `warning` default off. A song's copy is deleted from the app and cannot be brought back with Undo, and the app has no toast to hang an Undo on, so asking first is the safer pattern here.
- Title: "Remove this song?"
- Cascade heading "WHAT HAPPENS": "The copy in Reviewer is deleted" · "Your original file on the phone is not touched. You can add it again."
- For a link: title "Remove this link?" · "The link leaves your list" · "The song stays where it is online."
- Cancel leaves everything as it was. After Remove: the row disappears and a neutral Note says "Removed “Title”."

### Add link (dialog)

`EditorDialog` + `Field`, the same dialog the Settings pickers use.

- Title "Add a link". Subtitle: "Paste a web address that goes straight to an audio file (.mp3, .m4a, .aac or .wav). Links from YouTube, Spotify and similar sites cannot be used."
- One `Field`: label "LINK", placeholder "https://example.com/song.mp3", `autoCapitalize="none"`, `autoFocus`. No title field (the name comes from the link; fewer fields to type).
- `saveLabel` "Add link". `saveDisabled` while the field is empty after trim.
- `dirty` is true once something is typed, so Back and Cancel ask "Discard your changes?" first (the `EditorDialog` behaviour).
- **Validation runs on Save, not on every key** (`checkMusicLink`). A refusal keeps the dialog open, keeps the text and fills `error` (rust, 12.5):

| Reason | Placeholder message |
| :- | :- |
| `not_https` | "The link must start with https://." |
| `streaming_service` | "YouTube, Spotify and similar sites cannot be played here. Use a link straight to an audio file." |
| `invalid` | "That does not look like a web address." |
| already in the list | "That link is already in your list." |
| 100 links | "You have the most links you can add (100). Remove one to add another." |

- The dialog never checks the internet: adding a link works offline. A link that fails later is skipped in the exam (section 5).
- Success: the dialog closes, the row appears, and the status slot says "Link added."

### Add song (system picker)

`Button` → `expo-document-picker`, audio only, several files allowed. While copying, the button is busy. Results go to the status slot (see part 4). A cancelled picker does nothing and says nothing. Refusals: over 25 MB, the 31st file, a file that cannot be copied (storage full: "Not enough space on this phone to add “Title”.").

### Credits sheet (`BuiltInCreditsSheet`)

`Sheet` with `isScrollable`, `BottomSheetScrollView`, sticky header: title "Built-in tracks" and a 44 pt Close, exactly as `QuestionMapSheet` does. Body: a muted intro (placeholder, legal-compliance wording: "Calm piano recordings that are free to use.") and, per track, a block: title (`font.rowTitle`), then "Performer · Source" and "Licence: CC0" (or "Public Domain Mark"), 12.5 muted. Plain text only: no links, nothing to tap.

### States of the Music screen

| State | What the user sees |
| :- | :- |
| Loading (preferences not read yet) | `Bone` placeholders in place of the playback card (three rows) and of the track card (three rows). The Add buttons are inactive. A local file, so this is a split second. |
| Empty (no songs or links) | In the list's empty slot, a `Card` with `EmptyState inline`: icon `musicNote`, title "No songs of your own yet", subtitle "Add a song from this phone or paste a link. The built-in piano is below." The Add buttons sit above, so the next action is right there. |
| Error: file read | A broken preferences file loads as defaults (spec acceptance) and logs; no user-facing error, because nothing was lost that the user can fix. |
| Error: save | The warn `Note` "Could not save that change. Try again." The switch returns to its previous position. |
| Error: add song or link | As listed above: inline in the dialog (link) or in the status Note (songs). |
| Offline | Everything works except playing links. The offline Note appears when a link exists; link rows say "Link · offline". |
| Success | The new row appears, plus a live-region confirmation. No blocking dialogs. |

---

## 4. Take screen: the music button and its dot

`TakeHeader.tsx`, top row. Today: Quit (left), count pill (centre), Flag (right).

```
 [x Quit]      [ 7 / 30 ::: ]      [♪•] [flag]
```

- A new icon button **left of Flag**, in the same style as Flag: 44 × 44, `Icon musicNote` 22, `Pressable`, role button.
- The two right-hand buttons sit in one row. Give Quit the same width as that row when the music button shows (`minWidth` about 88) so the count pill stays centred. Check at 360 dp and at large text.
- **Shown only when "Music during exams" is on.** With it off the header is exactly as today.
- **Playing dot:** a 8 pt circle at the icon's top right, with a 2 pt ring in the header's surface colour. Colours come from the header tokens, `color.headerInk` for the dot and the icon while playing, `color.headerInkMuted` for the icon without the dot. The pair is guaranteed by the theme, in both the classic and the seasonal headers, so it needs no new contrast pair.
- States:

| State | Icon | Dot | Label read aloud |
| :- | :- | :- | :- |
| Playing | `musicNote`, `headerInk` | Yes | "Music, playing. Open the music player." |
| Paused (by the user, or the clock or Quit dialog) | `musicNote`, `headerInkMuted` | No | "Music, paused. Open the music player." |
| Loading the first track | same as paused | No | "Music, loading. Open the music player." |
| Off for this exam | same as paused | No | "Music, off for this exam. Open the music player." |
| Nothing to play | same as paused | No | "Music, nothing to play. Open the music player." |

- The dot is a shape that is present or absent, and the label says the state in words, so state never depends on colour alone.
- Tap opens the mini-player Sheet. The exam clock keeps running and the music keeps playing while it is open (as with the question list).

## 5. Take screen: the mini-player Sheet (`MusicPlayerSheet`)

`Sheet` with `isScrollable` and a sticky header, like `QuestionMapSheet` (so the content scrolls on a small phone at large text). Mounted in `TakeExamSession` next to `QuestionMapSheet`; opened with `useControlledSheet`.

```
 Music                              [x]     title (font.title 24) + 44 pt Close
 +-----------------------------------+      Row inside a Card
 | [♪]  Gymnopedie No. 1             |
 |      Built-in · 2 of 5            |      live region, polite
 +-----------------------------------+
 [|<]   [ ||  Pause ]   [>|]                PrimaryPill sheet | Button primary | PrimaryPill sheet
 [ shuffle Shuffle: off ] [ repeat Repeat: all ]    PrimaryPill, two in a row
 (!) Links need the internet. Skipping them.   Note warn, only when it applies
        Turn music off for this exam           Button quiet
```

- **Now playing:** a `Card` holding a `Row` (no `onPress`): leading the 32 pt `color.primaryTint` icon box with `musicNote` (the `SettingsSection` icon box), title = the track name (wraps to 3 lines at large text), subtitle = "Built-in · 2 of 5", "Your song · 2 of 5" or "Link · 2 of 5". While loading the subtitle is "Loading…".
- **Transport row.** Previous and Next are `PrimaryPill` `tone="sheet"`, icon-only (`skipPrevious`, `skipNext`) with `style` `minWidth: 52, minHeight: 52`, so the touch target is well over 44. Between them one `Button` `primary`, `flex: 1`: leading `pause` and "Pause" while playing, leading `playArrow` and "Play" while paused. This is the sheet's one primary action. With 1 playable track, Previous and Next are left out (nothing to go to).
- **Shuffle and Repeat.** Two `PrimaryPill`s with icon and label, side by side. The label carries the state: "Shuffle: on" / "Shuffle: off"; "Repeat: off" / "Repeat: all" / "Repeat: one" (icon `repeat`, or `repeatOnce` for one). `tone="navy"` when on, `tone="sheet"` when off, so the state is in the words first and the fill second. Repeat cycles off → all → one → off. These two change the saved preferences, the same values the Settings screen shows, so there is one source of truth.
- **Turn music off for this exam:** `Button` `quiet`. This stops the music for this exam only and saves nothing. The sheet then shows the "off for this exam" state below.
- Close: the 44 pt X, a drag down, the Android back button (`Sheet` already handles all three).

### States of the Sheet

| State | What the sheet shows |
| :- | :- |
| Playing / paused | As above. |
| Loading first track | Now playing row says "Loading…"; the Play/Pause button is "Pause" (it is already trying to play). |
| A track failed (decode error, link failed, 10 s timeout, offline link) | The player has already moved to the next playable one. A warn `Note` explains in one line: offline → "Links need the internet. Skipping them." Otherwise "A song could not be played and was skipped." The row for the failed track carries "Can't play this one" in the Settings list afterwards. |
| Nothing playable (none turned on, or all failed) | Transport, Shuffle and Repeat are left out. A neutral `Note` (icon `info`): "No songs to play. Turn some on in Settings › Music after your exam." Below it the quiet "Turn music off for this exam" button. The exam is never blocked. |
| Off for this exam | A neutral `Note`: "Music is off for this exam." and one `Button` `primary`: "Turn music on for this exam". Transport hidden. |
| Offline | Same as above: links skipped, everything else plays. |

### Failures during an exam (a deliberate difference from the spec's "toast")

The spec says a track that fails shows a toast and is skipped. This design **skips silently** during the exam and tells the user only if they open the Sheet. Reasons:
- A toast over the question text draws the eye away from the exam at the moment the person is concentrating.
- The app has no shared toast, and building one would break "no new component".
- Screen readers hear nothing in the middle of an answer; the state is one tap away in the Sheet, and the failed track shows in Settings.

If Ed wants the toast anyway, the least new design is `QuestionUndoToast`'s shell (ink background, 52 high, 5 s) without the Undo button, placed above the footer. That is a new component and needs Ed's OK.

---

## 6. Accessibility

**Labels**
- Header music button: see the table in section 4. Never "button" alone.
- Switch rows: role `switch`, label = the row title, `checked` state, hint = the row hint (as `SettingsSwitchRow` does).
- Track row: left part role `switch`, label "Title, On this phone, 4.2 MB" (the subtitle is part of the label), `checked` state. The remove button: role button, label "Remove Title". Built-in rows: the same, with no remove.
- Segmented Repeat: `radiogroup` with `radio` segments, `selected` state, the group labelled "Repeat".
- Transport: Previous "Previous song", Next "Next song" (icon-only, so a label is required); Play/Pause carry their visible text; Shuffle and Repeat pills carry their visible state text.
- Icons beside words are decorative (the `Icon` default hides them). Only the icon-only pills need labels.

**Touch targets** (all at least 44 pt iOS and 48 dp Android after hit slop)
- Switch rows 52, Add buttons 52, remove 34 + hitSlop 5 = 44, header music button 44, Sheet Close 44, transport 52, Shuffle/Repeat pills 38 + hitSlop 6 = 50, Segmented 32 + hitSlop 6 = 44.
- Android 48 dp: the remove button and Segmented are 44. These are the same controls the app already ships (`DeviceBackupRow`, Backup frequency). Enlarge both to 48 only if Ed wants Android's number everywhere. Flagged, not blocking.

**Reading order**
- Music screen: Back, "Music" heading, Music during exams, Shuffle, Repeat (Off, All, One), Add song, Add link, help note, status note, "Your songs and links, 3" eyebrow, then for each track the track switch followed by its Remove button, the footnote, "Built-in piano, 3", the three switches, "About the built-in tracks".
- Mini-player Sheet: title "Music", Close, now playing, Previous, Play/Pause, Next, Shuffle, Repeat, any Note, "Turn music off for this exam". Visual order equals reading order. On iOS, `Sheet` already traps VoiceOver inside it; on Android, Back closes it and TalkBack finds it after the exam content (existing `Sheet` behaviour).
- The now-playing subtitle is a polite live region, so a track change while the Sheet is open is read once.
- The status slot on the Music screen is a live region (Android) and uses `announceForAccessibility` on iOS.

**Text size**
- Rows use `Row`'s large-text behaviour (past `LARGE_TEXT` titles wrap to 3 lines). Track titles allow 2 lines normally and 3 when large. The Add buttons row stacks (one per line) past `LARGE_TEXT` so each label fits. `Segmented` uses `wrapAtLargeText`. Sheet content scrolls.

**Contrast.** Only existing pairs are used, all measured at 4.5:1 or more: `ink` and `inkMuted` on `surface` (6.4:1 and above), `rust` on `surface` (about 6.2:1) and on `rustTint` (about 5.4:1) for "Can't play" and the delete icon, `onPrimary` on `primary` (the Buttons). The playing dot and icon use the header's own `headerInk` and `headerInkMuted` pair.

**Motion.** No new animation. `Sheet` and `Switch` behave as elsewhere. The 500 ms fade at the end of an exam is audio only.

**Haptics.** None on the music controls. Haptics belong to the Next button only (Vibration row).

---

## 7. Copy placeholders (copywriter replaces; same keys can be reused)

| Where | Placeholder |
| :- | :- |
| Settings group title / summary | "Music" · "Off" or "On · 4 songs turned on" |
| Settings row | "Music during exams" · value "Off" / "On" |
| Notifications row (new) | "Sound on Next" · "A soft tick when you go to the next question. It follows your phone's silent mode." |
| Music screen eyebrow / title | "DURING EXAMS" · "Music" |
| Switch hint | "Plays while you answer. Never on other screens." |
| Rows | "Shuffle" · "Repeat" (Off, All, One) |
| Buttons | "Add song" · "Add link" · busy "Adding…" |
| Eyebrows | "YOUR SONGS AND LINKS" · "BUILT-IN PIANO" |
| Empty | "No songs of your own yet" / "Add a song from this phone or paste a link. The built-in piano is below." |
| Cap reached | "You have the most songs you can add (30). Remove one to add another." |
| Credits row / sheet | "About the built-in tracks" · "Built-in tracks" |
| Remove modal | "Remove this song?" / "Remove this link?" (see section 3) |
| Take header labels | see section 4 table |
| Sheet | "Music" · "Pause" · "Play" · "Previous song" · "Next song" · "Shuffle: off/on" · "Repeat: off/all/one" · "Turn music off for this exam" · "Turn music on for this exam" |

---

## 8. Acceptance (design level)

- [ ] Every control above is built from the existing components named; `check:ui` passes with only the two new `Icon` names.
- [ ] The Music screen shows loading, empty, error (save), offline and success states as listed.
- [ ] The header button appears only when music is on, shows the dot only while playing, and keeps the count pill centred at 360 dp and at large text.
- [ ] The Sheet reads and works in the order in section 6, and its Close, drag and Android Back all close it.
- [ ] Vibration and Sound on Next sit in Notifications on both platforms; neither is on the Music screen.
- [ ] No track failure interrupts the exam or shows a blocking dialog.

## Needs user testing

- Autoplay on opening an exam when music is on (the spec's choice). Some students may want to press Play themselves. If they do, the cheap change is a "Start playing" default that stays off.
- Whether a music-note button with a dot reads as "music, playing" to 11 to 13 year olds, or needs a text label like the Quit button.
- Whether iPhone users understand "Files app only" (Apple Music songs cannot be added) from one help line.
- Repeat default "All" and Shuffle default off, with only three built-in tracks: the same three tracks may feel repetitive. Consider asking legal-compliance for a fourth and fifth track.

## Follow-ups for mobile-react-native

- Use one `FlashList` on the Music screen with `ListHeaderComponent`, `ListEmptyComponent`, `ListFooterComponent`; drawn-card styling per row.
- "Can't play" marks are session memory only (no new field in the preferences file). If they should survive a restart, that needs a field in `MusicTrack`; ask Ed.
- `EditorDialog`'s Discard `Alert` and `ConfirmDeleteModal` are both RN `Modal`s: open the remove confirm through `useConfirmDelete` (it waits for a modal to finish closing) rather than directly from a dialog.
- Not done here (outside "don't edit other files"): the parent spec's Progress log line, which the main session can add.

## Progress log

- [ui-ux-designer] T-B2 UI half done (18 Dec 2026): Settings entry, Music screen, Add link and Add song flows, track rows, take header button and dot, mini-player Sheet, Next sound and Vibration placement, states, accessibility.
