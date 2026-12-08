#!/usr/bin/env bash
# Copyright (C) 2026 ArenStudio (Project Polaris)
# SPDX-License-Identifier: GPL-3.0-or-later

set -euo pipefail

DRY_RUN=0
if [[ "${1:-}" == "--dry-run" ]]; then
  DRY_RUN=1
elif [[ -n "${1:-}" ]]; then
  echo "Usage: $0 [--dry-run]" >&2
  exit 2
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OVERLAY_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$OVERLAY_DIR"

if [[ -n "$(git status --porcelain)" ]]; then
  echo "ERROR: Working tree is dirty. Commit or stash changes before running release-public.sh." >&2
  exit 1
fi

if [[ "$DRY_RUN" -eq 0 ]] && ! git remote get-url public >/dev/null 2>&1; then
  echo "ERROR: Git remote 'public' is not configured." >&2
  echo "Add it first, e.g.: git remote add public https://github.com/ddung7664/polaris-overlay.git" >&2
  exit 1
fi

ORIG_BRANCH="$(git symbolic-ref --short HEAD 2>/dev/null || git rev-parse HEAD)"
TMP_BRANCH="public-release-tmp-$$"

cleanup() {
  git checkout -q "$ORIG_BRANCH" >/dev/null 2>&1 || true
  git branch -D "$TMP_BRANCH" >/dev/null 2>&1 || true
}
trap cleanup EXIT

echo "[1/4] Creating sanitized branch '$TMP_BRANCH' from '$ORIG_BRANCH'..."
git checkout -q -b "$TMP_BRANCH"

echo "[2/4] Stripping private preset and internal spec files..."
if [[ -f "patches/0009-polaris-chzzk-preset.patch" ]]; then
  git rm -q -f "patches/0009-polaris-chzzk-preset.patch"
fi
if [[ -f "POLARIS_SPEC.md" ]]; then
  git rm -q -f "POLARIS_SPEC.md"
fi
if [[ -f "patches/series" ]]; then
  grep -v -x '0009-polaris-chzzk-preset\.patch' patches/series > patches/series.tmp
  mv patches/series.tmp patches/series
  git add patches/series
fi

if [[ -n "$(git status --porcelain)" ]]; then
  git commit -q -m "chore(release): strip personal preset and internal files for public push"
fi

echo "[3/4] Scanning repository for residual restricted keywords..."
if git grep -niI -E 'chzzk|navercdn|pstatic|akamaized|imasdk|치지직|통나무' -- . ':!scripts/release-public.sh'; then
  echo "ERROR: Restricted keyword(s) found in sanitized branch! Aborting public push." >&2
  exit 1
fi
echo "  - Leak check passed: 0 matches."

if [[ "$DRY_RUN" -eq 1 ]]; then
  echo "[4/4] --dry-run enabled: skipping git push public HEAD:main."
else
  echo "[4/4] Pushing sanitized branch to public/main..."
  git push public HEAD:main
fi
