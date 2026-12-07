#!/usr/bin/env bash
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.

set -euo pipefail

export TMPDIR="/e/polaris-build/tmp"
mkdir -p "$TMPDIR"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OVERLAY_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
MOZILLA_SRC="/e/polaris-build/mozilla-source"

if [[ ! -d "$MOZILLA_SRC" ]]; then
  echo "ERROR: Upstream source directory not found: $MOZILLA_SRC" >&2
  echo "Clone Firefox ESR into $MOZILLA_SRC before running prepare.sh." >&2
  exit 1
fi

UNOFFICIAL_BRANDING="$MOZILLA_SRC/browser/branding/unofficial"
TARGET_BRANDING="$MOZILLA_SRC/browser/branding/polaris"

if [[ ! -d "$UNOFFICIAL_BRANDING" ]]; then
  echo "ERROR: Expected upstream branding directory not found: $UNOFFICIAL_BRANDING" >&2
  exit 1
fi

echo "[1/4] Preparing Polaris branding at $TARGET_BRANDING..."
rm -rf "$TARGET_BRANDING"
cp -a "$UNOFFICIAL_BRANDING" "$TARGET_BRANDING"
cp -a "$OVERLAY_DIR/branding/polaris/." "$TARGET_BRANDING/"

echo "[2/4] Installing mozconfig..."
cp -f "$OVERLAY_DIR/mozconfig" "$MOZILLA_SRC/mozconfig"

echo "[3/4] Installing enterprise policies.json..."
mkdir -p "$MOZILLA_SRC/browser/app/distribution"
cp -f "$OVERLAY_DIR/policies/policies.json" "$MOZILLA_SRC/browser/app/distribution/policies.json"

echo "[4/4] Applying patches from patches/series..."
SERIES_FILE="$OVERLAY_DIR/patches/series"
if [[ -f "$SERIES_FILE" ]]; then
  while IFS= read -r raw_line || [[ -n "$raw_line" ]]; do
    line="${raw_line%$'\r'}"
    line="${line#"${line%%[![:space:]]*}"}"
    line="${line%"${line##*[![:space:]]}"}"
    [[ -z "$line" || "$line" == \#* ]] && continue

    PATCH_PATH="$OVERLAY_DIR/patches/$line"
    if [[ ! -f "$PATCH_PATH" ]]; then
      echo "ERROR: Patch listed in series not found: $PATCH_PATH" >&2
      exit 1
    fi

    if git -C "$MOZILLA_SRC" apply --reverse --check "$PATCH_PATH" >/dev/null 2>&1; then
      echo "  - Already applied: $line"
    else
      echo "  - Applying: $line"
      git -C "$MOZILLA_SRC" apply --whitespace=nowarn "$PATCH_PATH"
    fi
  done < "$SERIES_FILE"
else
  echo "  - No patches/series file found; skipping."
fi

echo ""
echo "Polaris overlay applied successfully."
echo "Next steps inside MozillaBuild shell:"
echo "  cd $MOZILLA_SRC"
echo "  ./mach build"
echo "  ./mach package"
