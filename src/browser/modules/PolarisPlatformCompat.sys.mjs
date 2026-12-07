/* Copyright (C) 2026 ArenStudio (Project Polaris)
 * SPDX-License-Identifier: GPL-3.0-or-later */

/**
 * Compatibility module stub.
 * CHZZK 1080p URI rewriting is handled in C++ (nsHttpChannel::AsyncOpen),
 * and UI/ad-skip synchronization runs in PolarisPlatformCompatChild.
 */
export const PolarisPlatformCompat = {
  init() {},
  uninit() {},
};
