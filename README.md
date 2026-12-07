# Project Polaris (`polaris-overlay`)

**Polaris** is an open-source, native Mozilla Gecko (`Firefox ESR`) desktop browser for Windows 10/11 (x86_64), tailored for StelLive viewers and fandom communities.

This repository (`polaris-overlay`) contains the branding overlay, patches, enterprise policies, build configuration (`mozconfig`), and automation scripts applied on top of an upstream Firefox ESR source tree stored locally at `E:\polaris-build\mozilla-source`.

## Repository Layout

```text
polaris-overlay/
├── branding/polaris/          # Polaris branding overlay (applied over browser/branding/unofficial)
│   ├── content/               # about:dialog logo & wordmark asset specs
│   ├── locales/en-US/         # Fluent & legacy brand strings
│   ├── branding.nsi           # Windows NSIS installer strings
│   ├── configure.sh           # Build-time brand variables
│   └── firefox.ico            # Polaris application icon (placeholder)
├── patches/
│   └── series                 # Ordered patch list applied by scripts/prepare.sh
├── policies/
│   └── policies.json          # Default enterprise policies (telemetry/Pocket disabled)
├── scripts/
│   ├── setup-env.ps1          # Phase 1 Windows E: drive directory & env var helper
│   ├── prepare.sh             # Applies branding, mozconfig, policies, and patches to ESR source
│   └── publish.ps1            # Archives installer + SHA256SUMS and optionally uploads via SCP
├── LICENSE                    # GNU General Public License v3.0 (GPL-3.0-or-later)
├── LICENSE-MPL-2.0            # Mozilla Public License v2.0 (for upstream Gecko / Mozilla-derived files)
├── NOTICE                     # Upstream Gecko/Firefox attribution & non-affiliation notices
├── mozconfig                  # Windows x86_64 release build options
└── POLARIS_SPEC.md            # Full Architecture & Implementation Spec
```

## Phase 1 Quick Start (Windows 10/11 x86_64)

1. **Bootstrap local `E:` environment & check toolchains (PowerShell):**
   ```powershell
   .\scripts\setup-env.ps1
   ```
   Ensure Visual Studio 2022 Build Tools (`E:\Tools\VS2022`), MozillaBuild (`E:\Tools\mozilla-build`), and Bitdefender exclusions (`E:\polaris-build`, `E:\Tools\mozilla-build`, `E:\Tools\VS2022`) are configured.

2. **Clone Firefox ESR into `E:\polaris-build\mozilla-source`** and run `./mach bootstrap` inside MozillaBuild shell.

3. **Apply the Polaris overlay & build (MozillaBuild MSYS2 shell):**
   ```bash
   cd /e/polaris-build/polaris-overlay
   ./scripts/prepare.sh

   cd /e/polaris-build/mozilla-source
   ./mach build
   ./mach package
   ```

4. **Archive / publish the generated installer (PowerShell):**
   ```powershell
   .\scripts\publish.ps1 -Version 0.1.0
   ```

## License & Notices

* **Project Polaris (Larger Work) & Original Modules/Scripts:** Licensed under the **GNU General Public License v3.0 or later (`GPL-3.0-or-later`)** ([`LICENSE`](LICENSE)), pursuant to MPL 2.0 Section 3.3 (Secondary Licenses).
* **Upstream Mozilla Gecko / Firefox ESR & Mozilla-derived files:** Remain licensed under **MPL 2.0** ([`LICENSE-MPL-2.0`](LICENSE-MPL-2.0)) with all original copyright headers and `about:license` preserved.
* Polaris is an independent build based on Mozilla Gecko / Firefox ESR source code and is **not** affiliated with, endorsed by, or sponsored by the Mozilla Foundation or Mozilla Corporation.
* See [`NOTICE`](NOTICE) and [`POLARIS_SPEC.md`](POLARIS_SPEC.md) for full licensing, trademark separation, and StelLive fan-project disclaimers.
