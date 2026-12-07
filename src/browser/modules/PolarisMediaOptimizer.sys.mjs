/* Copyright (C) 2026 ArenStudio (Project Polaris)
 * SPDX-License-Identifier: GPL-3.0-or-later */

/**
 * Generic media optimization module stub.
 * Rule-based HLS URI rewriting executes in C++ (nsHttpChannel::AsyncOpen),
 * and UI/pre-roll skip synchronization runs in PolarisMediaOptimizerChild.
 */
export const PolarisMediaOptimizer = {
  init() {},
  uninit() {},
};
