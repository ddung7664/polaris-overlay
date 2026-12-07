#!/usr/bin/env bash
# Copyright (C) 2026 ArenStudio (Project Polaris)
# SPDX-License-Identifier: GPL-3.0-or-later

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

copy_if_changed() {
  local src="$1"
  local dst="$2"
  mkdir -p "$(dirname "$dst")"
  if [[ -f "$dst" ]] && cmp -s "$src" "$dst"; then
    return 1
  fi
  cp -f "$src" "$dst"
  return 0
}

echo "[1/4] Preparing Polaris branding at $TARGET_BRANDING..."
STAGING_BRANDING="$TMPDIR/polaris-branding-stage"
rm -rf "$STAGING_BRANDING"
cp -a "$UNOFFICIAL_BRANDING" "$STAGING_BRANDING"
cp -a "$OVERLAY_DIR/branding/polaris/." "$STAGING_BRANDING/"

mkdir -p "$TARGET_BRANDING"
updated_branding=0
while IFS= read -r -d '' src_file; do
  rel_path="${src_file#"$STAGING_BRANDING/"}"
  if copy_if_changed "$src_file" "$TARGET_BRANDING/$rel_path"; then
    updated_branding=$((updated_branding + 1))
  fi
done < <(find "$STAGING_BRANDING" -type f -print0)

# Remove stale files that no longer exist in staging
while IFS= read -r -d '' dst_file; do
  rel_path="${dst_file#"$TARGET_BRANDING/"}"
  if [[ ! -f "$STAGING_BRANDING/$rel_path" ]]; then
    rm -f "$dst_file"
  fi
done < <(find "$TARGET_BRANDING" -type f -print0)
find "$TARGET_BRANDING" -type d -empty -delete 2>/dev/null || true
rm -rf "$STAGING_BRANDING"
echo "  - Branding files updated: $updated_branding"

L10N_KO_DIR="/e/polaris-build/state/l10n-central/ko"
if [[ -d "$L10N_KO_DIR" ]] && [[ -d "$OVERLAY_DIR/branding/polaris/locales/ko" ]]; then
  updated_ko=0
  for ko_file in brand.ftl brand.properties; do
    src_ko="$OVERLAY_DIR/branding/polaris/locales/ko/$ko_file"
    dst_ko="$L10N_KO_DIR/browser/branding/polaris/$ko_file"
    if [[ -f "$src_ko" ]] && copy_if_changed "$src_ko" "$dst_ko"; then
      updated_ko=$((updated_ko + 1))
    fi
  done
  echo "  - Korean branding l10n files updated: $updated_ko"
fi

echo "[1b/4] Syncing Polaris overlay sources into $MOZILLA_SRC/browser..."
rm -f \
  "$MOZILLA_SRC/browser/modules/PolarisPlatformCompat.sys.mjs" \
  "$MOZILLA_SRC/browser/actors/PolarisPlatformCompatChild.sys.mjs"

PRESET_PATCH="$(find "$OVERLAY_DIR/patches" -maxdepth 1 -name '0009-*.patch' | head -n 1 || true)"
preset_applied=0
if [[ -n "$PRESET_PATCH" ]] && [[ -f "$PRESET_PATCH" ]] && git -C "$MOZILLA_SRC" apply --reverse --check "$PRESET_PATCH" >/dev/null 2>&1; then
  preset_applied=1
fi

if [[ -d "$OVERLAY_DIR/src/browser" ]]; then
  updated_src=0
  while IFS= read -r -d '' src_file; do
    rel_path="${src_file#"$OVERLAY_DIR/src/browser/"}"
    if [[ "$rel_path" == "locales/ko/browser/preferences/polaris.ftl" ]] && [[ "$preset_applied" -eq 1 ]]; then
      continue
    fi
    if copy_if_changed "$src_file" "$MOZILLA_SRC/browser/$rel_path"; then
      updated_src=$((updated_src + 1))
    fi
  done < <(find "$OVERLAY_DIR/src/browser" -type f -print0)
  echo "  - Overlay source files updated: $updated_src"
fi

echo "[2/4] Installing mozconfig..."
if copy_if_changed "$OVERLAY_DIR/mozconfig" "$MOZILLA_SRC/mozconfig"; then
  echo "  - Updated mozconfig"
else
  echo "  - Unchanged mozconfig (mtime preserved)"
fi

echo "[3/4] Installing enterprise policies.json..."
if copy_if_changed "$OVERLAY_DIR/policies/policies.json" "$MOZILLA_SRC/browser/app/distribution/policies.json"; then
  echo "  - Updated policies.json"
else
  echo "  - Unchanged policies.json (mtime preserved)"
fi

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

if [[ -d "$L10N_KO_DIR" ]] && [[ -d "$MOZILLA_SRC/browser/locales/ko" ]]; then
  synced_ko_l10n=0
  while IFS= read -r -d '' ko_src; do
    ko_rel="${ko_src#"$MOZILLA_SRC/browser/locales/ko/"}"
    if copy_if_changed "$ko_src" "$L10N_KO_DIR/browser/$ko_rel"; then
      synced_ko_l10n=$((synced_ko_l10n + 1))
    fi
  done < <(find "$MOZILLA_SRC/browser/locales/ko" -type f -name 'polaris*.ftl' -print0)
  echo "  - Synced Korean overlay FTLs to l10n-central: $synced_ko_l10n"
fi

echo ""
echo "Polaris overlay applied successfully."
echo "Next steps inside MozillaBuild shell:"
echo "  cd $MOZILLA_SRC"
echo "  # Full / C++ / .ico changes:"
echo "  ./mach build && ./mach package"
echo "  # UI / SVG / PNG / WebExtension-only fast rebuild:"
echo "  ./mach build faster && ./mach package"
echo "  # Fast rebuild + Korean (ko) localization & installer:"
echo "  ./mach build faster && ./mach package && ./mach build installers-ko && ./mach build chrome-ko"
