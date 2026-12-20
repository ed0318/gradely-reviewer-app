# Reviewer: daily inspiration screen, three art directions

Status: **DRAFT, waiting for Ed to pick A, B or C (18 Dec 2026).** No product code. Owner: graphic-artist.
Replaces the look of `src/features/inspiration/components/InspirationCard.tsx` (and the mock at `src/features/mockPreview/components/InspirationCard.tsx`). The rules for when it shows, what it picks and what it remembers (`reviewer-daily-verse-and-exam-extras.md`, D-A1 to D-A4) do not change.

The screen is full screen, white, shown once per Manila day after login. The verse or quote is the hero. One button, "Let's go". The app logo stays small. Previews (390 x 844, drawn in Chrome with the real fonts) are in `docs/specs/reviewer-inspiration-design-previews/`: `side-by-side-verse.png`, `side-by-side-quote.png`, `side-by-side-longest-verse.png`, and one PNG per direction and kind.

Widths in React Native can differ about 3% from the previews. Check the longest verse on a real 360 pt Android and a 390 pt iPhone before release.

## Shared rules (all three)

### Font: DM Serif Display (the one new font)

> **Superseded (21 Dec 2026).** The DM Serif Display files, including the Italic, were deleted from the repo, and the font is no longer loaded. The shipped quote uses Public Sans Medium (`font.ui`, `PublicSans_500Medium`), upright, in `InspirationHeroText.tsx`; there is no italic and no verse. Everywhere below that names DM Serif Display or its Italic for the quote is the original draft, kept for history.

- Why: a warm, high-contrast display serif that stays sharp at 22 to 36 pt on a phone. Static files (no variable axes, which React Native cannot drive), a real italic, and a Regular weight that is already strong enough for a hero, so no weight juggling.
- Licence: SIL Open Font License 1.1. Designer Colophon Foundry (Google Fonts metadata). Source: `https://github.com/google/fonts/tree/main/ofl/dmserifdisplay`. Files are the unmodified originals.
- In place already:
  - `assets/fonts/DMSerifDisplay-Regular.ttf` (76,580 bytes)
  - `assets/fonts/DMSerifDisplay-Italic.ttf` (71,208 bytes)
  - `assets/fonts/DMSerifDisplay-OFL.txt` (the official OFL text)
- Load it with `useFonts` from `expo-font`, inside the inspiration component's hook. Do **not** add it to the `expo-font` plugin list in `app.json` (that is a config change and moves the runtime fingerprint). Do not touch `package.json`. Metro bundles a `require`d `.ttf` as a normal asset, so it goes out by OTA.

```ts
const [areFontsLoaded, fontError] = useFonts({
  DMSerifDisplay_400Regular: require('../../../../assets/fonts/DMSerifDisplay-Regular.ttf'),
  DMSerifDisplay_400Regular_Italic: require('../../../../assets/fonts/DMSerifDisplay-Italic.ttf'),
});
```

- Both platforms use the key as the `fontFamily` (no `face()` split, since runtime-loaded fonts are named by key). Never set `fontWeight` or `fontStyle` on these two; the italic is its own family key.
- Until `areFontsLoaded || fontError`, keep the card at opacity 0 (the splash is usually still up). On `fontError`, fall back to `font.title` (Zilla Slab Bold) at the same sizes and log `[reviewer] inspiration font not loaded`. The card must never wait on the font to be tappable once shown.
- Verify before the OTA: resolve the runtimes as usual (memory: OTA fingerprint gotcha). Expected: unchanged.
- Legal-compliance: the OFL asks that the licence text travels with the font. It is in the repo beside the files; add DM Serif Display to whatever the app shows for open-source credits, if it has such a screen (none found in `src`).

### Everything else uses fonts already in the app

Public Sans (`font.eyebrow` = 600, `font.uiRegular` = 400), JetBrains Mono (`font.mono` = 500, `font.monoStrong` = 600). Kalam stays out: the theme keeps it for a teacher's remark only.

### Sizes by length (verse or quote text, as displayed, English or Tagalog)

Count characters of the string being drawn. Measured in Chrome with the real font. Line counts at the widths below are real, not guessed; the longest bundled verse is about 250 characters.

| Characters | A and C: size / line height | B: size / line height |
| :- | :- | :- |
| up to 70 | 36 / 46 (A), 34 / 44 (C) | 34 / 44 |
| 71 to 140 | 30 / 39 (A), 28 / 38 (C) | 28 / 37 |
| 141 to 200 | 26 / 34 (A), 25 / 33 (C) | 24 / 32 |
| over 200 | 22 / 29 | 22 / 29 |

Measured line counts (Regular, text width 334 / 302): 54 chars at 36 = 3 lines; 129 chars at 30 = 6 / 6 lines at 28; 187 chars at 26 = 7 lines at 334; 250 chars at 22 = 9 / 10 lines. Italic runs about 3% narrower. Quotes are at most 71 characters, so they always land in the first or second row.

- Scale the size by `Math.min(1, screenWidth / 390)`, rounded to 0.5, so a 360 pt phone keeps the same wrapping.
- `maxFontSizeMultiplier={1.15}` on the verse, `1.3` on the label, reference and button.
- The text block sits in a `ScrollView` (`flexGrow: 1`, `justifyContent: 'center'`, `bounces={false}`, `showsVerticalScrollIndicator={false}`) so a short screen, a big system font or a very long Tagalog verse scrolls. The button is pinned outside it.

### Colours (all from `src/theme/theme.ts` unless marked new)

| Name | Hex | Token |
| :- | :- | :- |
| Page | `#FFFFFF` | `color.canvas` (seasonal builds may tint it a hair; the art is transparent and sits on it) |
| Ink | `#172233` | `color.ink` |
| Navy | `#123A63` | `color.primary` |
| Quiet text | `#565E6C` | `color.inkMuted` |
| Clay | `#8A5A12` | `color.clay` |
| Tint | `#E6EDF5` | `color.primaryTint` |
| Highlighter | `#FFF0A6` | `color.highlight` |
| Margin red | `#B0352B` | `color.margin` |
| Sun yellow | `#FFCF3F` | the logo sash (`SASH_YELLOW`), not a token |
| Sun edge / gold | `#E5A91C` | the logo sash edge (`SASH_EDGE`), not a token |
| Brush mid / hill | `#CFDDEC`, `#D3E1F0` | art only, art files hold them |

No gradients anywhere. Rays and rings are flat shapes with a fixed opacity.

### Contrast (computed, WCAG relative luminance)

| Pair | Ratio |
| :- | :- |
| Ink on white (verse in A, C) | 15.99 |
| Navy on white (verse in B, label in C) | 11.60 |
| Navy on ruling `#E4EBF3` (B verse over the ledger lines) | 9.65 |
| Quiet text on white (translation line) | 6.54 |
| Quiet text on ruling `#E4EBF3` (B label, translation) | 5.44 |
| Clay on white (A label, C reference) | 5.91 |
| Clay on ray tint `#FFF7DE` | 5.52 |
| Ink on highlighter (B reference) | 13.91 |
| White on navy (all three buttons) | 11.60 |

Rule for placement: no text sits on the sun, its two rings, the bottom hills, the brush strokes or the laurel. In A the text region starts at y 262 (sun rings end at y 204) and ends at y 690; in B the region is y 190 to 690, clear of both brushes. Decorative marks (sun, rays, leaves, quote mark, yellow ring) are not text and carry no contrast requirement; the buttons and text carry it. The yellow ring around A's button is 1.47:1 on white, which is fine because the navy pill inside it (11.6:1) is the control's edge.

### Verse and quote, in every direction

| | Verse | Quote |
| :- | :- | :- |
| Label (`INSPIRATION_EYEBROW`) | `VERSE FOR TODAY` | `THOUGHT FOR TODAY` |
| Hero text | DM Serif Display **Regular** | ~~DM Serif Display Italic~~ now Public Sans Medium, upright |
| Ornament above the text | none (scripture gets no quote marks) | `inspiration-quote-mark.svg`, 46 x 34, in the direction's accent |
| Footer | reference, then `World English Bible` (or `Ang Dating Biblia 1905` for Tagalog) | author if the quote has one; nothing if `author` is null |

Spacing for the quote: label, 14 or 16 gap, quote mark, 10 or 12 gap, text. The footer rules are per direction below. A quote never shows a reference line.

### Logo

`AppIconTile` only, never redrawn, wrapped in `accessibilityElementsHidden` and `importantForAccessibility="no-hide-descendants"` (as the current card does). Size 36 (A, B) or 40 (C). It is the smallest thing on the screen.

### Layout conventions

Numbers are for a 390 x 844 phone with a 47 pt top inset and a 34 pt bottom inset. In code take `insets.top`, `insets.bottom` and `space.footerBottom` (26 on iOS, 12 on Android); do not hard-code the notch. Where a number is "from the top" it is absolute on the reference phone; engineers anchor art by edge as stated (top-anchored art at `top: 0`, bottom-anchored art at `bottom: 0`, both full width, height = width x aspect ratio).

Button bottom edge: `insets.bottom + space.footerBottom` from the bottom, i.e. y 784 on the reference iPhone.

Wide screens (tablet): cap the content column at 440, centre it, and let the art keep screen width.

### Entrance (optional, all three)

Reanimated 4, with `useReducedMotion()` (same as `FlashcardCard`). **Reduced motion on: nothing animates, everything draws at its final state in the first frame.** Animate only opacity and a small translate. The button is tappable from the first frame in every case; the total is under 1.0 s.

### Accessibility

- Reading order: label, verse or quote, footer (reference and translation as one element: "Philippians 4:13, World English Bible"), button. The verse keeps `accessibilityRole="header"`.
- Art and logo are hidden from screen readers. All art is decorative (`alt` not needed).
- Button hit area is 56 pt high, full column width. Label "Let's go" (copy owner: copywriter).

### Art files

Folder: `src/features/mockPreview/inspirationArt/`. All plain SVG: `path`, `circle`, `g` only; no filters, gradients, masks, `<style>`, classes, text or images (checked with `xmllint` and a grep). Rendered in Chrome as a stand-in for the build.

Metro has no SVG transformer here and `package.json` must not change, so use them the way `src/theme/seasonArt/*.ts` does: paste the file text into a `.ts` string constant (copied verbatim) and draw it with `SvgXml` from `react-native-svg`. The quote mark uses `fill="currentColor"`; pass `color={...}` to `SvgXml`.

| File | Size | Used by | Anchor |
| :- | :- | :- | :- |
| `inspiration-a-first-light-sky.svg` | 390 x 420 | A | top, full width |
| `inspiration-a-first-light-hills.svg` | 390 x 150 | A | bottom, full width |
| `inspiration-a-sunrise-ornament.svg` | 44 x 22 | A | inline, above the footer |
| `inspiration-b-brush-top.svg` | 390 x 230 | B | top, full width |
| `inspiration-b-brush-bottom.svg` | 390 x 200 | B | bottom, full width |
| `inspiration-b-highlighter-swipe.svg` | 200 x 34 (stretches) | B | behind the reference, `preserveAspectRatio="none"` |
| `inspiration-b-button-brush.svg` | 320 x 56 (stretches) | B | behind the button label, `preserveAspectRatio="none"` |
| `inspiration-c-laurel-crest.svg` | 390 x 150 | C | top 96, full width |
| `inspiration-c-laurel-divider.svg` | 160 x 28 | C | inline, above the footer |
| `inspiration-quote-mark.svg` | 46 x 34 | A, B, C (quotes only) | inline, `currentColor` |

Layer and group ids are named by part (`rays`, `sun`, `hill-back`, `sprig-left`, `arm-right`, `berries`, `gem`, `stroke-main` and so on) so the art can be animated later without redrawing. Pivot for the sun: its centre (195, 130) in the sky file.

---

## Direction A: First Light

**Idea.** A sun comes up over the top of the page and its rays fall behind the words, over two soft blue hills at the bottom. Hopeful, bright, the plainest of the three, and the most "morning". Everything is centred.

**Type.**

| Part | Family | Size / line | Other |
| :- | :- | :- | :- |
| Verse | `DMSerifDisplay_400Regular` | ladder above (36 / 46 for the sample) | ink, centred |
| Quote | ~~`DMSerifDisplay_400Regular_Italic`~~ now `PublicSans_500Medium`, upright | same ladder | ink, centred |
| Label | `font.eyebrow` (Public Sans 600) | 11 / 14, letter spacing 1.8, uppercase | clay |
| Reference | `font.eyebrow` | 15 / 20, letter spacing 0.3 | ink |
| Translation | `font.uiRegular` | 12 / 16 | quiet text |
| Author (quote) | `font.eyebrow` | 15 / 20 | ink |

**Colours.** Page white; sun `#FFCF3F`, rings `#FFCF3F` at 24% and 12%, rays `#FFCF3F` at 17% (all in the art); hills `#E6EDF5` and `#D3E1F0`; ornament and quote mark `#E5A91C`; button navy with a `#FFCF3F` ring.

**Layout (390 x 844).**

| Item | Position |
| :- | :- |
| Sky art | top 0, 390 x 420. Sun centre (195, 130), disc radius 34, rings 54 and 74 |
| Hills art | bottom 0, 390 x 150 |
| Logo | 36 x 36, left 24, top = inset 47 + 12 = 59 |
| Text region | left and right 28, y 262 to 690, content centred both ways |
| Inside the region | label (14 high), 14 gap, verse, 22 gap, ornament 44 x 22, 8 gap, reference (20), 2 gap, translation (16) |
| Button | outer ring 334 x 64 at y 720 to 784, radius 32, 2 border `#FFCF3F`, 2 padding; inner navy pill 56 high, radius 28 |

Quote: label, 16 gap, quote mark in `#E5A91C`, 12 gap, italic text, 22 gap, ornament, 8 gap, author. With no author, the ornament alone closes the quote.

**Button.** Navy pill, `font.eyebrow` 16, white, letter spacing 0.3, inside a thin sun-yellow ring (the sun's corona). Android ripple `RIPPLE_ON_PRIMARY` clipped to the inner pill (`PRESS_CLIP`); iOS `IOS_DIM` on the inner pill. The ring does not change.

**Entrance (full motion).** Sun group: translateY +24 to 0 and opacity 0 to 1, 700 ms, ease-out. Rays: opacity 0 to 1, 900 ms, delay 100. Label and text: opacity 0 to 1 and translateY +10 to 0, 450 ms, delay 250. Footer: fade 350 ms, delay 450. Hills, logo and button: fade 300 ms, delay 500.

## Direction B: Brush Notes

**Idea.** The app's own class-record page: ruled lines, the red margin, a highlighter, a navy brush. The verse is written on it, left aligned, large, and its reference is highlighted like a line a student marked. Two soft blue brush strokes sweep in from the corners. The closest of the three to the look of the rest of the app.

**Type.**

| Part | Family | Size / line | Other |
| :- | :- | :- | :- |
| Verse | `DMSerifDisplay_400Regular` | B ladder (34 / 44 for the sample) | navy, left aligned |
| Quote | ~~`DMSerifDisplay_400Regular_Italic`~~ now `PublicSans_500Medium`, upright | same ladder | navy, left aligned |
| Label | `font.mono` (JetBrains Mono 500) | 11 / 14, letter spacing 1.4, uppercase | quiet text |
| Reference | `font.monoStrong` (JetBrains Mono 600) | 14 / 20 | ink, on the highlighter |
| Translation | `font.mono` | 11 / 16 | quiet text |
| Author (quote) | `font.monoStrong` | 14 / 20, prefixed with an em dash | ink, on the highlighter |

**Colours.** Page white with the app's ruling (`<Paper margin={44} />`, which already draws the `#E4EBF3` lines and the red margin line at 45% opacity); brush strokes `#E6EDF5`, `#CFDDEC`, slivers `#F4F8FC`; highlighter `#FFF0A6`; quote mark `#8FB2D6` (the logo's blue); verse and button navy.

**Layout (390 x 844).**

| Item | Position |
| :- | :- |
| Ruling and margin | `Paper` with `margin={44}`, behind everything |
| Top brush | top 0, 390 x 230 (strokes enter from the right) |
| Bottom brush | bottom 0, 390 x 200 (strokes enter from the left, behind the button) |
| Logo | 36 x 36, left 60, top 59 |
| Text column | left 60, right 28 (302 wide), region y 190 to 690, content centred vertically, left aligned |
| Inside | label, 12 gap, verse, 24 gap, reference chip, 6 gap, translation |
| Reference chip | text 14 / 20 with padding 6 x 12; behind it the highlighter swipe stretched to the chip, `preserveAspectRatio="none"` (measure with `onLayout`) |
| Button | left 60, right 28 (302 wide), 56 high, y 728 to 784 |

Quote: label, 14 gap, quote mark in `#8FB2D6` aligned left, 10 gap, italic text, 24 gap, author chip (same highlighter) or nothing.

**Button.** The navy brush-pass shape behind a white `font.eyebrow` 16 label (letter spacing 0.3). The Pressable is the full 302 x 56 rectangle (the hit area). Because the edge is ragged, no Android ripple and no clip: press feedback is opacity 0.85 on both platforms. Set `android_ripple` off for this one only.

**Entrance (full motion).** Top brush: translateX +24 to 0 and opacity 0 to 1, 600 ms, ease-out. Bottom brush: translateX -24 to 0, opacity, 600 ms, delay 80. Label and text: fade and translateY +10 to 0, 450 ms, delay 200. Reference chip: fade 300 ms, delay 450. Button and logo: fade 300 ms, delay 450.

## Direction C: Laurel Crest

**Idea.** A diploma. A laurel wreath, the old sign of honours, cradles the app logo as its seal; a double ruled frame holds the page; the verse is centred and formal, with a small laurel spray dividing it from the reference in gold-brown. Made for board-exam reviewees and parents who see the screen. The most formal and the most ornamental.

**Type.**

| Part | Family | Size / line | Other |
| :- | :- | :- | :- |
| Verse | `DMSerifDisplay_400Regular` | C ladder (34 / 44 for the sample) | ink, centred |
| Quote | ~~`DMSerifDisplay_400Regular_Italic`~~ now `PublicSans_500Medium`, upright | same ladder | ink, centred |
| Label | `font.eyebrow` | 11 / 14, letter spacing 2.4, uppercase | navy |
| Reference | `DMSerifDisplay_400Regular_Italic` | 20 / 26 | clay |
| Translation | `font.uiRegular` | 12 / 16 | quiet text |
| Author (quote) | `DMSerifDisplay_400Regular_Italic` | 20 / 26 | clay |

**Colours.** Page white; laurel line `#123A63` at 1.4 stroke; berries and gem `#E5A91C`; frame lines `color.line` (`#D0DAE6`) and `color.rule` (`#E4EBF3`); quote mark `#E5A91C`; button navy with a gold hairline.

**Layout (390 x 844).**

| Item | Position |
| :- | :- |
| Frame, outer | left and right 14, top = inset 47 + 6 = 53, bottom = inset 34 (y 810); 1 border `color.line`, radius 22. A plain `View`, no SVG |
| Frame, inner | inset 5 more; 1 border `color.rule`, radius 17 |
| Crest art | top 96, 390 x 150, so the seal's centre is at y 166 |
| Logo (seal) | 40 x 40, left 175, top 146, inside the wreath |
| Text region | left and right 40, y 248 to 702, content centred both ways |
| Inside | label, 14 gap, verse, 20 gap, divider 160 x 28, 6 gap, reference (26), 2 gap, translation |
| Button | left and right 40 (310 wide), 56 high, y 728 to 784, radius 4 |

Quote: label, 14 gap, quote mark in `#E5A91C`, 10 gap, italic text, 20 gap, divider, 6 gap, author. With no author, the divider closes the quote.

**Button.** Navy rectangle, radius 4, with a 1 px `#E5A91C` hairline inset 3 px (radius 2), label `font.eyebrow` 16 white, letter spacing 0.6. The hairline is 5.5:1 on navy. Android ripple `RIPPLE_ON_PRIMARY` clipped to the rectangle; iOS `IOS_DIM`.

**Entrance (full motion).** Crest and seal: opacity 0 to 1 and scale 0.96 to 1 about the seal centre, 600 ms, ease-out. Label and text: fade and translateY +10 to 0, 450 ms, delay 200. Divider and footer: fade 350 ms, delay 420. Button: fade 300 ms, delay 500.

---

## Which one

- **A** is the lightest and most hopeful, and the safest for 11-year-olds and adults alike. It is my pick if Ed wants one answer.
- **B** is the one that looks most like the rest of Reviewer (ruled page, highlighter), so it feels part of the app and not a poster.
- **C** is the most formal and suits board reviewees best. It is also the busiest to look at.

The three differ in layout (centred sun / left-aligned page / framed crest), accent (yellow / blue and highlighter / navy and gold), and button (ringed pill / brush pass / ruled seal), while sharing one font, one set of sizes and one quote rule, so any of them is built the same way.

## Build checklist for the engineer

1. Wrap the chosen direction's art files as `.ts` string constants (verbatim) and draw with `SvgXml`. Do not add an SVG transformer.
2. Add the `useFonts` call above; no `app.json` or `package.json` change.
3. One component per file, around 200 lines: `InspirationScreenFrame` (art + safe areas), `InspirationHero` (label, text, ornament, footer, ladder), `InspirationButton`, and a pure `pickInspirationTextSize.ts` with a unit test for the ladder (boundaries at 70, 140, 200 characters; width scale at 360 and 390).
4. Keep `InspirationCardView` and the host unchanged; only the presentation changes.
5. Check on a device: the 250-character verse and a Tagalog verse on a 360 pt Android; reduced motion on (nothing moves); system font at 130%; the font-failure fallback; the Reviewer logo is not announced by VoiceOver or TalkBack.

## Not covered

Translations of the labels and the author lines are copywriter's. The seasonal themes are not designed for this screen; if a season is on, the white page and this art stay as drawn.

## Progress log

- [graphic-artist] three directions, font, art and spec done (18 Dec 2026); waiting for Ed's pick
