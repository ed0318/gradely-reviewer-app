# Reviewer music and Next feedback: copy (T-B2, copy half)

Spec: `reviewer-daily-verse-and-exam-extras.md` (D-A8, D-A10, D-B1 to D-B7, Phase B acceptance).
Written 18 Dec 2026 by copywriter. Status: ready for the builders; the credits text waits for legal-compliance (T-B1).

Voice, matched to the Reviewer app: second person, calm, no contractions in the app (voice guide, "Reviewer inspiration and exam feel words"), "internet" not "network", "phone" not "device", numerals for counts, sizes as "25 MB". Buttons are verbs. Every error says what to do next. Text in `{braces}` is filled in by the code. Spelling "license" follows the landing legal pages.

Existing rows this extends (not changed): Settings › Notifications › "Vibration" with the hint "A short buzz when you go to the next question." (`useVibrationSettingsRow.ts`).

## 1. Settings › Notifications (Next feedback)

| Key | String | Where used |
| :- | :- | :- |
| `settings.nextSound.label` | Sound on Next | Notifications group, new switch row after Vibration. Default off |
| `settings.nextSound.hint` | A soft tick when you go to the next question. | Same row, hint line |
| `settings.vibration.label` | Vibration | Unchanged. Shown on iOS too from Phase B (haptics) |
| `settings.vibration.hint` | A light vibration when you go to the next question. | Replaces "A short buzz…" so it is true on iPhone (a light tap) and Android. Optional; keep the old line if you prefer no change |

## 2. Settings index (entry to the Music screen)

| Key | String | Where used |
| :- | :- | :- |
| `settings.music.rowLabel` | Music | Row in `app/settings/index.tsx` that opens Music |
| `settings.music.rowHint` | Your own songs while you take an exam. | Same row |
| `settings.music.summaryOff` | Off | Row value when music is off |
| `settings.music.summaryOn` | On · {count} tracks | Row value; "On · 1 track" for exactly 1 |

## 3. Settings › Music screen (`app/settings/music.tsx`)

| Key | String | Where used |
| :- | :- | :- |
| `music.title` | Music | Screen title |
| `music.on.label` | Music during exams | Main switch row. Default off |
| `music.on.hint` | Plays only on the exam screen. You can turn it off for one exam from the music button. | Hint under the switch |
| `music.help.volume` | Use your phone's volume buttons to change the volume. | Small note under the switch |
| `music.section.builtin` | Built-in tracks | Header of the built-in list |
| `music.section.yours` | Your tracks | Header of the user list |
| `music.section.yoursCount` | {count} of 30 songs from your phone | Small line next to "Your tracks". Counts files only |
| `music.builtin.rowHint` | Built-in piano | Hint on each built-in row (the row's switch uses the track title as its label) |
| `music.track.switchLabel` | Play {title} during exams | Screen reader label for each track's switch |
| `music.add.fromPhone` | Add from phone | Button |
| `music.add.link` | Add link | Button |
| `music.help.formats` | MP3, M4A, AAC or WAV files, up to 25 MB each. You can add 30 songs. | Help line under the add buttons (both platforms) |
| `music.help.iosFiles` | On iPhone, songs come from the Files app. Songs in the Apple Music app cannot be added. | Second help line, iOS only |
| `music.empty.title` | No songs of your own yet | Empty state of "Your tracks" (built-ins still show above) |
| `music.empty.body` | Add a song from your phone or a link to an audio file. The built-in piano tracks are ready to use. | Empty state body |
| `music.noneOn.note` | No track is turned on. Turn one on to hear music during exams. | Note when music is on but every track is off |
| `music.shuffle.label` | Shuffle | Switch row. Default off |
| `music.shuffle.hint` | Plays your tracks in a random order. | Hint |
| `music.repeat.label` | Repeat | Row that opens the choices. Default All tracks |
| `music.repeat.hint` | What happens when a track ends. | Hint |
| `music.repeat.off` | Off | Choice. Stops after the last track |
| `music.repeat.all` | All tracks | Choice. Starts again from the first track |
| `music.repeat.one` | One track | Choice. Plays the same track again |
| `music.backups.note` | Your songs and track list stay on this phone. They are not included in backups, so add them again if you restore on a new phone. | Note at the bottom of the screen |
| `music.track.statusCannotPlay` | Cannot play | Mark on a track that could not be decoded |
| `music.track.statusNeedsInternet` | Needs internet | Mark on a link when the phone is offline |
| `music.track.statusLink` / `statusFile` / `statusFileSize` | Link / On this phone / On this phone · {size} | Second line of a link, and of a song from the phone (with its size when known) |
| `music.track.removeA11y` | Remove {title} | Screen reader label of the round delete button |
| `music.add.adding` | Adding… | Label of "Add from phone" while files are copied |
| `music.file.moreRefused` | and {count} more | Last line when more than 3 files were refused |
| `music.offline.note` | You are offline. Links need the internet. Songs on this phone and the built-in piano still play. | Note on the Music screen when the phone is offline and the list has a link |
| `music.status.ok` | OK | Button that clears the status note (the app shows these as a note with OK, not a toast) |
| `music.loading.a11y` | Loading music settings | Screen reader label while the screen loads |
| `music.eyebrow.duringExams` | DURING EXAMS | Small line above the Music title (capitals follow the app's headings) |
| `music.about.close` | Close the track details | Screen reader label of the close button in the About sheet |

Notes (18 Dec): the Settings row that opens Music reads "Music during exams" with the group title "Music" (the row label in section 2 is superseded). Its value is "On" or "Off"; the group summary uses `settings.music.summaryOn/Off`. Small headings and field labels such as YOUR TRACKS, BUILT-IN TRACKS and LINK TO AN AUDIO FILE are shown in capitals, as the rest of the app does.

### Remove a track (`ConfirmDeleteModal`, `tone="primary"`, `confirmWord={null}`)

| Key | String | Where used |
| :- | :- | :- |
| `music.remove.title` | Remove this track? | Modal title |
| `music.remove.cascadeHeading` | WHAT HAPPENS | Same heading the Leave dialog uses |
| `music.remove.fileLabel` | “{title}” is taken off your list | Item label, for a song from the phone |
| `music.remove.fileDetail` | The copy saved in Gradely Reviewer is deleted. Your original song is not touched. | Item detail, for a song from the phone |
| `music.remove.linkLabel` | “{title}” is taken off your list | Item label, for a link |
| `music.remove.linkDetail` | Only the link is removed. The audio on that site is not touched. | Item detail, for a link |
| `music.remove.confirm` | Remove track | Confirm button |
| `music.remove.cancel` | Cancel | Cancel button. `ConfirmDeleteModal` takes no custom cancel label, so "Keep" is not used (final, 18 Dec) |
| `music.remove.toast` | Track removed | Toast after removing |

## 4. Add link modal

| Key | String | Where used |
| :- | :- | :- |
| `music.link.title` | Add a link | Modal title |
| `music.link.fieldLabel` | Link to an audio file | Field label (the placeholder is never the only label) |
| `music.link.placeholder` | https://example.com/song.mp3 | Placeholder |
| `music.link.help` | Use a direct link to an MP3, M4A, AAC or WAV file. It needs the internet to play. | Helper text under the field |
| `music.link.add` | Add link | Primary button |
| `music.link.cancel` | Cancel | Secondary button |
| `music.link.error.notHttps` | The link must start with https://. Links that start with http:// cannot be used. | `checkMusicLink` reason `not_https` |
| `music.link.error.streamingService` | Links from YouTube, Spotify, Apple Music, SoundCloud and Facebook cannot be played here. Use a direct link to an audio file, or add a song from your phone. | Reason `streaming_service`. One message for all five hosts |
| `music.link.error.notAudio` | This is not a link to an audio file. Use a link that ends in .mp3, .m4a, .aac or .wav. | Reason `invalid` |
| `music.link.error.listFull` | Your list is full (100 tracks). Remove one to add another. | Link cap |
| `music.link.error.duplicate` | This link is already in your list. | Reason `duplicate` |
| `music.link.error.saveFailed` | Could not save that change. Try again. | The link could not be saved (also the Music screen's save-failed note) |
| `music.link.toast.added` | Link added | Toast after adding |

## 5. File errors (Add from phone)

| Key | String | Where used |
| :- | :- | :- |
| `music.file.error.tooBig` | “{name}” is over 25 MB. Pick a smaller file. | Over the size cap |
| `music.file.error.tooMany` | You can add up to 30 songs from your phone. Remove one to add another. | The 31st file |
| `music.file.error.copyFailed` | Could not add “{name}”. Check that your phone has free space, then try again. | The copy into `Documents/music/` failed |
| `music.file.toast.added` | Song added | Toast after one file |
| `music.file.toast.addedMany` | {count} songs added | Toast after several files |

## 6. Playback problems (never block the exam)

| Key | String | Where used |
| :- | :- | :- |
| `music.toast.trackFailed` | Could not play “{title}”. Skipping to the next track. | Toast when a track fails and another follows |
| `music.toast.trackFailedLast` | Could not play “{title}”. | Toast when no other track is left |
| `music.toast.needsInternet` | “{title}” needs the internet. Skipping it. | Toast for a link while offline |
| `music.sheet.nothingPlayable` | No track can play right now. Your exam is not affected. | Quiet note inside the Sheet |

Section 6 note (18 Dec): the exam screen shows no toasts. The two playback-problem lines live in the Sheet (section 7), and `music.toast.*` are not used. `music.sheet.nothingPlayable` is used as written.

## 7. Exam screen: header button and mini-player Sheet

| Key | String | Where used |
| :- | :- | :- |
| `music.header.a11yLabel` | Music player | Screen reader label of the music-note button in `TakeHeader` |
| `music.header.a11yHint` | Opens the music controls | Its hint |
| `music.header.a11yPlaying` | Music player, playing | Label while the playing dot shows |
| `music.sheet.title` | Music | `Sheet` title |
| `music.sheet.nothingYet` | Nothing playing | Track line before the first track starts |
| `music.sheet.previous` | Previous track | Screen reader label |
| `music.sheet.play` | Play | Screen reader label |
| `music.sheet.pause` | Pause | Screen reader label |
| `music.sheet.next` | Next track | Screen reader label |
| `music.sheet.shuffleOn` | Shuffle, on | Screen reader label (state in the label) |
| `music.sheet.shuffleOff` | Shuffle, off | Screen reader label |
| `music.sheet.repeatOff` | Repeat, off | Screen reader label |
| `music.sheet.repeatAll` | Repeat, all tracks | Screen reader label |
| `music.sheet.repeatOne` | Repeat, one track | Screen reader label |
| `music.sheet.turnOff` | Turn music off for this exam | Text button at the bottom of the Sheet. Spec wording kept |
| `music.sheet.turnedOffToast` | Music is off for this exam. | Note at the top of the Sheet while music is off for this exam (no toast is used) |
| `music.sheet.turnOn` | Turn music on for this exam | Button under that note. Pairs with `music.sheet.turnOff`. Final |
| `music.sheet.skippingLinks` | Links need the internet, so they are skipped. | Warn note in the Sheet while the phone is offline and the list has links. Final; replaces the toast `music.toast.needsInternet` |
| `music.sheet.trackSkipped` | A track could not play, so it was skipped. You can see which one in Settings. | Warn note in the Sheet after a track fails. Final; replaces the toasts `music.toast.trackFailed` and `trackFailedLast`. Settings shows the "Cannot play" mark |
| `music.sheet.close` | Close the music player | Screen reader label of the close button |
| `music.sheet.kindBuiltin` / `kindFile` / `kindLink` | Built-in / Your song / Link | Start of the track's second line: "{kind} · {position} of {count}" |
| `music.sheet.loading` | Loading… | Second line while a track loads |
| `music.sheet.shuffleLabel` | Shuffle: on / Shuffle: off | Visible text of the Shuffle pill |
| `music.sheet.repeatLabel` | Repeat: off / Repeat: all / Repeat: one | Visible text of the Repeat pill. Tapping cycles off, all, one |
| `music.header.a11yPaused` / `a11yLoading` / `a11yOff` / `a11yNothing` | Music player, paused / Music player, loading / Music player, off for this exam / Music player, nothing to play | Other states of the header button's label |

## 8. About the built-in tracks (credits; text for each track comes from legal-compliance, T-B1)

| Key | String | Where used |
| :- | :- | :- |
| `music.about.heading` | About the built-in tracks | Heading of the section at the bottom of Settings › Music, or its own screen |
| `music.about.intro` | The built-in tracks are calm piano recordings that come with Gradely Reviewer. The title, performer, source and license of each one are listed below. | Intro line |
| `music.about.trackTitle` | {title} | Row title (from legal) |
| `music.about.trackPerformer` | Performed by {performer} | Row line (from legal) |
| `music.about.trackSource` | Source: {source} | Row line (from legal) |
| `music.about.trackLicense` | License: {license} | Row line (from legal) |

## Notes for the builders and reviewers

- **Contractions.** The acceptance list says "Can't play". The app voice has no contractions, so the mark reads "Cannot play". "Your phone's" in `music.help.volume` is a possessive, not a contraction.
- **Silent switch.** The Next sound hint does not mention the silent switch, because it plays when music is on and is muted when music is off (D-B4). If QA finds users confused, add: "A phone on silent will not play it unless music is on."
- **No claims about the music.** Nothing says the built-in tracks are "free", "royalty-free" or "licensed" until legal-compliance closes T-B1. The intro only says the details are listed.
- **Needs legal-compliance.** `music.about.*` (license wording per track) and the Terms line on user-supplied music (T-A1). The streaming-service refusal names YouTube, Spotify, Apple Music, SoundCloud and Facebook only as a plain fact; it makes no claim about their terms.
- **Open choice for the designer.** Whether "About the built-in tracks" is a section on the Music screen or its own screen. Strings work for both.
