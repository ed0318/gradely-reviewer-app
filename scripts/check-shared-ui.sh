#!/usr/bin/env bash
# Drift check: the UI Reviewer shares with gradely-app must stay identical to it.
#
# Compares every file in src/components (and season/), src/theme, src/layout and src/data
# that Reviewer has under the same path in ../gradely-app/src, and fails on any
# difference outside the allow-list below. Files that exist only in Reviewer
# (Button, Note, PointsButton, ...) are its own and are not compared.
#
# Usage: scripts/check-shared-ui.sh [path-to-gradely-app]   (default ../gradely-app)
set -euo pipefail

REVIEWER_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
GRADELY_ROOT="${1:-$REVIEWER_ROOT/../gradely-app}"

if [ ! -d "$GRADELY_ROOT/src" ]; then
  echo "gradely-app not found at $GRADELY_ROOT (pass its path as the first argument)" >&2
  exit 2
fi

# Differences that are meant to stay. Each says why; change one only on purpose.
ALLOWED=(
  "theme/theme.ts"                      # space.footerBottom: the gap under a pinned footer button (screen review C-7); carry it to gradely-app if its footers change
  "components/AccountButton.tsx"        # data source: Reviewer's account, not the gradebook
  "components/ScreenHeader.tsx"         # points pill where gradely-app has the bell
  "components/TabBar.tsx"               # no share bar or laptop bar; reports its height to the tour
  "components/Splash.tsx"               # the tagline
  "components/AppIconTile.tsx"          # the yellow REVIEWER sash across the tile (Ed, 12 Dec)
  "components/Segmented.tsx"            # wrapAtLargeText: the Exams status filter wraps to a 2 x 2 grid at large text (default off, so every other use is as gradely-app)
  "components/Icon.tsx"                 # Reviewer's tab and points icon names, a11y hide on every glyph
  "components/Sheet.tsx"                # bottom padding is the safe-area inset on iOS too (home indicator); gradely-app's Sheet has the same gap, its owner decides; isScrollable (question list scrolls); accessible={false} so a sheet's content is in the screen reader tree, and accessibilityViewIsModal (iOS) on a wrapper while open so VoiceOver skips the screen behind it (carry both to gradely-app)
  "components/Row.tsx"                  # optional accessibilityLabel, so a row reads as one spoken line
  "components/StatBar.tsx"              # one spoken label for the whole bar instead of each figure
  "components/NoticeModal.tsx"          # announces its changes to a screen reader
  "components/OtaUpdateModal.tsx"       # the words say Gradely Reviewer and name its data (topics, exams) instead of the gradebook; behaviour is the same
  "components/BellButton.tsx"           # Reviewer notices hooks + spoken words; a double tap opens the list once (useOpenOnce)
  "components/BackBar.tsx"              # isDisabled: a send in flight cannot be left
  "components/Collapsible.tsx"          # accessibilityState expanded, accessibilityLabel, tourTarget
  "components/ConfirmDeleteModal.tsx"   # keepItems, extraAction (Review flagged in the Submit confirm)
  "components/DateTimeField.tsx"        # takes a Date and the phone's format: Reviewer has no preferences
  "components/EditorDialog.tsx"         # multiline Field
  "components/season/SeasonBand.tsx"        # clearRight
  "components/season/SeasonHeaderBlock.tsx" # clearRight
)

# Files that match gradely-app once one line is swapped back. Each is "path|Reviewer's line|gradely-app's line":
# the file is compared with the Reviewer's line replaced by gradely-app's, so every other line must still be identical.
SWAPPED=(
  "components/PlacePicker.tsx|title: 'Where you live'|title: 'Where you teach'"   # the sheet title is for students, not teachers
)

swapped_entry() {
  local candidate="$1" entry
  for entry in "${SWAPPED[@]}"; do
    [ "${entry%%|*}" = "$candidate" ] && { printf '%s' "$entry"; return 0; }
  done
  return 1
}

is_allowed() {
  local candidate="$1" entry
  for entry in "${ALLOWED[@]}"; do
    [ "${entry%% *}" = "$candidate" ] && return 0
  done
  return 1
}

drifted=0
compared=0
cd "$REVIEWER_ROOT/src"
while IFS= read -r file; do
  relative="${file#./}"
  [ -f "$GRADELY_ROOT/src/$relative" ] || continue
  is_allowed "$relative" && continue
  compared=$((compared + 1))
  if swapped="$(swapped_entry "$relative")"; then
    reviewer_line="$(printf '%s' "$swapped" | cut -d'|' -f2)"
    gradely_line="$(printf '%s' "$swapped" | cut -d'|' -f3)"
    if ! grep -qF -- "$reviewer_line" "$relative"; then
      echo "SWAP   src/$relative no longer has the line: $reviewer_line (remove or fix its SWAPPED entry)" >&2
      drifted=$((drifted + 1))
      continue
    fi
    if ! diff -q <(RL="$reviewer_line" GL="$gradely_line" awk '{ i = index($0, ENVIRON["RL"]); if (i) $0 = substr($0, 1, i - 1) ENVIRON["GL"] substr($0, i + length(ENVIRON["RL"])); print }' "$relative") "$GRADELY_ROOT/src/$relative" >/dev/null; then
      echo "DRIFT  src/$relative (compared with its allowed line swapped)"
      { diff -u "$GRADELY_ROOT/src/$relative" "$relative" || true; } | sed -n '1,20p'
      drifted=$((drifted + 1))
    fi
  elif ! diff -q "$relative" "$GRADELY_ROOT/src/$relative" >/dev/null; then
    echo "DRIFT  src/$relative"
    { diff -u "$GRADELY_ROOT/src/$relative" "$relative" || true; } | sed -n '1,20p'
    drifted=$((drifted + 1))
  fi
done < <(find ./components ./theme ./layout ./data -type f \( -name '*.ts' -o -name '*.tsx' -o -name '*.json' \) -not -path '*/__tests__/*' | sort)

# Their tests travel with them: a copied component keeps its copied test.
while IFS= read -r file; do
  relative="${file#./}"
  [ -f "$GRADELY_ROOT/src/$relative" ] || continue
  compared=$((compared + 1))
  if ! diff -q "$relative" "$GRADELY_ROOT/src/$relative" >/dev/null; then
    echo "DRIFT  src/$relative"
    drifted=$((drifted + 1))
  fi
done < <(find ./components ./theme ./layout ./data -type f -path '*/__tests__/*' -name '*.ts*' | sort)

for entry in "${ALLOWED[@]}"; do
  path="${entry%% *}"
  [ -f "$REVIEWER_ROOT/src/$path" ] || { echo "ALLOW-LIST  src/$path no longer exists: remove it from the list" >&2; drifted=$((drifted + 1)); }
done

if [ "$drifted" -gt 0 ]; then
  echo "$drifted shared file(s) differ from gradely-app (of $compared compared)." >&2
  exit 1
fi
echo "Shared UI matches gradely-app: $compared files compared, ${#ALLOWED[@]} allowed differences, ${#SWAPPED[@]} with one line swapped."
