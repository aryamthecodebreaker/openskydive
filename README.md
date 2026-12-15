<p align="center">
  <img src="./web/public/og-card.png" alt="OpenSkydive — Open-source real-time AI desktop interface" width="100%" />
</p>

<p align="center">
  <a href="https://github.com/aryamthecodebreaker/openskydive/actions/workflows/ci.yml"><img src="https://github.com/aryamthecodebreaker/openskydive/actions/workflows/ci.yml/badge.svg" alt="CI Status" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-0284c7.svg" alt="MIT License" /></a>
  <a href="https://openskydive.aryam.me"><img src="https://img.shields.io/badge/website-openskydive.aryam.me-0b0f17.svg" alt="Website" /></a>
  <img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-059669.svg" alt="Platforms" />
</p>

# OpenSkydive

**An open-source, cross-platform, BYOK real-time AI desktop interface** inspired by OpenAI Skydive — built for **Windows, macOS, and Linux**.

Speak or type naturally. OpenSkydive sees your active display, projects live click-through visual guides over any app, or controls the cursor and keyboard directly — with **Mouse Escape**, **Double-Tap `Esc`**, **Active Window Privacy Guard**, and **deterministic sensitive-action confirmations** built into the core.

- **Website & Interactive Simulator**: https://openskydive.aryam.me *(mirror: https://openskydive.vercel.app)*
- **Report Errors & Feature Requests**: https://github.com/aryamthecodebreaker/openskydive/issues/new

---

## One-Line Terminal Install

### Windows (PowerShell)
```powershell
irm https://openskydive.aryam.me/install.ps1 | iex
```

### macOS & Linux
```bash
curl -fsSL https://openskydive.aryam.me/install.sh | sh
```

Then configure & launch:
```bash
openskydive config   # Interactive terminal setup (Gemini, OpenAI, Anthropic, or local Ollama)
openskydive          # Launch floating HUD + click-through screen overlay + system tray
openskydive guide    # Start in Guide Mode (visual overlays only — OS input locked off)
openskydive doctor   # Verify hardware specs, live DPI-v2 input bridge, and provider status
```

---

## Key Capabilities

- **Cross-Platform, Zero-Compile OS Input Engine**:
  - **Windows**: Persistent inline C# `user32.dll` worker with **Per-Monitor DPI Awareness v2** (`SetProcessDpiAwarenessContext(-4)`) and true Win32 `SendInput` `KEYEVENTF_UNICODE` typing (accurate at 100%, 125%, 150%, and 200% scaling — no `node-gyp` C++ build failures).
  - **macOS**: Native Quartz `CoreGraphics` + `System Events` mouse, drag, scroll, typing, and hotkeys.
  - **Linux**: `xdotool` click, drag, scroll, typing, and active-window inspection.
- **Guide Mode & Control Mode**: Flip instantaneously between *Guide Mode* (boxes, numbered steps, curved arrows, callouts with OS input locked) and *Control Mode* (smooth cursor glide, clicks, Unicode typing, drags, and hotkeys).
- **Zero-API-Key Overlay Demo**: Click the Overlay Demo icon in the HUD or system tray immediately after install to verify transparent click-through annotations on your desktop before entering any API key.
- **Multi-Provider BYOK + 100% Local Ollama**:
  - **Google Gemini**: Bidirectional **Gemini Live WebSocket** audio + frame streaming, plus `gemini-2.5-flash` vision loop (`<95 MB` local RAM).
  - **OpenAI & Compatible**: `gpt-4.1`, OpenRouter, Groq, or self-hosted vLLM.
  - **Anthropic Claude**: `claude-sonnet-4` vision loop.
  - **Ollama (100% Private Local)**: Auto-discovers your pulled models in Settings (`qwen2.5vl:3b` recommended for 12–16 GB laptops; `qwen2.5vl:7b` for 24 GB+).
- **Five-Layer Human-First Safety** (see [SECURITY.md](./SECURITY.md)):
  1. **Mouse Escape**: Physically move your mouse (`>32px`) to immediately pause AI control.
  2. **Global Double-Tap `Esc`**: Tap `Esc` twice within `450ms` to halt and clear overlays (single `Esc` passes through normally).
  3. **Deterministic Action Classifier**: Pauses for confirmation before destructive deletes, outbound messages/emails, payments/checkouts, privileged commands, or credential fields.
  4. **Active Window Privacy Guard**: Automatically refuses to capture screenshots or act when password managers or security dialogs (`1Password`, `Bitwarden`, `KeePass`, `Windows Security`, `Credential Manager`, `Keychain Access`) are focused.
  5. **Local-Only Keys & Audit Trail**: Keys stay in `~/.openskydive/config.json` (`0600`) and action verdicts log locally to `~/.openskydive/logs/audit.jsonl`.

---

## Monorepo Architecture

```text
openskydive/
├── packages/shared/       # Normalized 0..1000 action contracts, safety classifier, privacy guard & tests
├── apps/desktop/          # Electron HUD, click-through overlay, tray, multi-monitor, OS bridges & CLI
├── scripts/               # One-line installers: install.ps1 (Windows) and install.sh (macOS / Linux)
└── web/                   # Interactive landing page & live browser desktop simulator
```

---

## Local Development

```bash
pnpm install
pnpm test
pnpm typecheck
pnpm build
pnpm --filter openskydive start
```

---

## Reporting Bugs & Errors

Found a bug or want to request a provider or platform improvement? Open an issue directly on GitHub:
- **Issues & Bug Reports**: https://github.com/aryamthecodebreaker/openskydive/issues/new

---

## License

MIT © 2026 Aryam Goyal & OpenSkydive Contributors
