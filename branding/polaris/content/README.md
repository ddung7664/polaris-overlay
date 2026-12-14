# Polaris Branding Content Assets

This directory (`branding/polaris/content/`) overlays `browser/branding/unofficial/content/` in the upstream Firefox ESR tree during `scripts/prepare.sh`.

Before shipping a public release, replace the inherited unofficial placeholder assets with custom Polaris starlight artwork matching the specifications below:

| File | Location | Specification |
| :--- | :--- | :--- |
| `firefox.ico` | `branding/polaris/firefox.ico` | Multi-resolution Windows ICO (`16x16`, `32x32`, `48x48`, `256x256` RGBA PNG-compressed) |
| `about-logo.png` | `branding/polaris/content/about-logo.png` | `192x192` transparent PNG (`about:dialog` / `about:` logo) |
| `about-logo@2x.png` | `branding/polaris/content/about-logo@2x.png` | `384x384` transparent PNG (HiDPI `@2x` logo) |
| `about-wordmark.svg` | `branding/polaris/content/about-wordmark.svg` | Vector SVG wordmark for "Polaris" shown in `about:dialog` |

> **Note:** Until `about-logo.png`, `about-logo@2x.png`, and `about-wordmark.svg` are placed here, `scripts/prepare.sh` copies `browser/branding/unofficial` as the base and overlays only the files present in `branding/polaris/`.
