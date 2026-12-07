# Copyright (C) 2026 ArenStudio (Project Polaris)
# SPDX-License-Identifier: GPL-3.0-or-later

pane-polaris-title = Polaris
    .title = { pane-polaris-title }

polaris-settings-header =
    .heading = Polaris

polaris-compat-group =
    .label = CHZZK Streaming & Playback

polaris-chzzk-direct-1080p =
    .label = Direct 1080p high-quality stream connection (CHZZK)
    .description = Transparently rewrites matching HLS 480p manifest URIs to 1080p in the C++ network channel and syncs quality labels.

polaris-chzzk-skip-video-ads =
    .label = Auto-skip CHZZK pre-roll & mid-roll video ads
    .description = Detects active player video ads without blocking ad SDK requests, seeks to the end, and triggers skip buttons.
