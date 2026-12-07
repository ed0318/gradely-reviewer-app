#!/usr/bin/env bash
# Drift check: the UI Reviewer shares with gradely-app must stay identical to it.
#
# Compares every file in src/components (and season/), src/theme and src/layout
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
  "components/AccountButton.tsx"        # data source: Reviewer's account, not the gradebook
  "components/ScreenHeader.tsx"         # points pill where gradely-app has the bell
  "components/TabBar.tsx"               # no share bar, laptop bar or tour
  "components/Splash.tsx"               # the Reviewer highlighter and tagline
  "components/Icon.tsx"                 # Reviewer's tab and points icon names, a11y hide on every glyph
  "components/BackBar.tsx"              # isDisabled: a send in flight cannot be left
  "components/Collapsible.tsx"          # accessibilityState expanded
  "components/ConfirmDeleteModal.tsx"   # keepItems
  "components/DateTimeField.tsx"        # takes a Date and the phone's format: Reviewer has no preferences
  "components/EditorDialog.tsx"         # multiline Field
  "components/season/SeasonBand.tsx"        # clearRight
  "components/season/SeasonHeaderBlock.tsx" # clearRight
)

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
  if ! diff -q "$relative" "$GRADELY_ROOT/src/$relative" >/dev/null; then
    echo "DRIFT  src/$relative"
    { diff -u "$GRADELY_ROOT/src/$relative" "$relative" || true; } | sed -n '1,20p'
    drifted=$((drifted + 1))
  fi
done < <(find ./components ./theme ./layout -type f \( -name '*.ts' -o -name '*.tsx' \) -not -path '*/__tests__/*' | sort)

# Their tests travel with them: a copied component keeps its copied test.
while IFS= read -r file; do
  relative="${file#./}"
  [ -f "$GRADELY_ROOT/src/$relative" ] || continue
  compared=$((compared + 1))
  if ! diff -q "$relative" "$GRADELY_ROOT/src/$relative" >/dev/null; then
    echo "DRIFT  src/$relative"
    drifted=$((drifted + 1))
  fi
done < <(find ./components ./theme ./layout -type f -path '*/__tests__/*' -name '*.ts*' | sort)

for entry in "${ALLOWED[@]}"; do
  path="${entry%% *}"
  [ -f "$REVIEWER_ROOT/src/$path" ] || { echo "ALLOW-LIST  src/$path no longer exists: remove it from the list" >&2; drifted=$((drifted + 1)); }
done

if [ "$drifted" -gt 0 ]; then
  echo "$drifted shared file(s) differ from gradely-app (of $compared compared)." >&2
  exit 1
fi
echo "Shared UI matches gradely-app: $compared files compared, ${#ALLOWED[@]} allowed differences."
