# Contributing to OpenSkydive

Thank you for helping make open-source desktop AI fast, cross-platform, and safe!

## Development Setup

```bash
git clone https://github.com/aryamthecodebreaker/openskydive.git
cd openskydive
pnpm install
pnpm test
pnpm build
```

## Workspace Structure

- `packages/shared/` — Normalized `0..1000` action types, deterministic safety classifier, Active Window Privacy Guard, system prompts, and unit tests.
- `apps/desktop/` — Electron floating HUD, click-through transparent overlay, zero-compile OS input bridges (Windows User32 DPI-v2, macOS Quartz, Linux `xdotool`), multi-provider adapters, and CLI (`bin/openskydive.js`).
- `scripts/` — One-line installers (`install.ps1` and `install.sh`).
- `web/` — Interactive landing site & browser simulator (`openskydive.aryam.me`).

## Before Opening a Pull Request

1. Run `pnpm test` and `pnpm typecheck`.
2. Run `pnpm build` to verify shared, desktop, and web all compile cleanly.
3. Keep OS input bridges zero-compile (avoid introducing native `node-gyp` C++ addons that break one-line installs).
4. Open bug reports or feature proposals at https://github.com/aryamthecodebreaker/openskydive/issues/new.
