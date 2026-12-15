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

### Your computer. Your AI. Your rules.

**An open-source, cross-platform, BYOK alternative to OpenAI Skydive** — built for **Windows, macOS, and Linux**.

Speak or type naturally. OpenSkydive sees your active display, projects live click-through visual guides over any app, or controls your cursor and keyboard directly — with **Mouse Escape**, **Double-Tap `Esc`**, **Active Window Privacy Guard**, and **deterministic sensitive-action confirmations** enforced locally before any OS event fires.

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
openskydive bench    # Measure local OS input bridge & safety guard latency on your machine
```

---

## OpenSkydive vs. OpenAI Skydive

OpenAI's proprietary continuous audiovisual inference engine is purpose-built for ultra-low cloud latency. OpenSkydive focuses on **hardware freedom, provider freedom, local privacy, and auditable open-source safety**.

| Capability | OpenAI Skydive | OpenSkydive (MIT) |
| --- | --- | --- |
| **Windows** | Coming soon | **Supported today** (Per-Monitor DPI-v2 + Win32 `SendInput`) |
| **macOS** | Supported | Supported (Quartz `CoreGraphics` + `System Events`) |
| **Linux** | Not supported | Supported (`xdotool`) |
| **License & Source** | Proprietary | **100% Open Source (MIT)** |
| **Subscription Lock-in** | ChatGPT Pro / Business Premium | **None (BYOK or 100% Free Local Ollama)** |
| **Model Flexibility** | OpenAI only | **Gemini Live, OpenAI/OpenRouter, Claude, Local Ollama** |
| **Click-Through Overlays** | Yes | Yes (Guide Mode + Control Mode + zero-key Demo) |
| **Mouse Escape & Double-Esc** | Yes | Yes (deterministic local guard) |
| **Active Window Privacy Guard** | — | **Yes** (auto-pauses on 1Password, Bitwarden, KeePass, Windows Security) |
| **Live Stream Transport** | Proprietary native audiovisual model | Gemini Live WebSocket (adaptive 4 FPS diff-gated) + REST vision |

---

## Local vs. Cloud Privacy Boundaries

| Component | Cloud BYOK (Gemini / OpenAI / Claude) | Local Mode (Ollama `127.0.0.1:11434`) |
| --- | --- | --- |
| **Screen capture & SHA-1 frame diff** | 100% local | 100% local |
| **Active Window Privacy Guard** | 100% local (blocks capture before upload) | 100% local |
| **Mouse Escape & Double-Tap `Esc`** | 100% local (`user32.dll` / Quartz) | 100% local |
| **Safety classifier & approval gate** | 100% local (`packages/shared/src/safety.ts`) | 100% local |
| **API keys & action audit log** | Local `~/.openskydive/` (`0600`) | Local `~/.openskydive/` (`0600`) |
| **Model inference (screen + prompt)** | Sent directly to your chosen provider API | **100% local — zero bytes leave your machine** |

---

## Measured Local Overhead (`openskydive bench`)

Measured directly on an **Intel Core i5-8350U (4C/8T) · 15.8 GB RAM · Windows 11** ultrabook:

```text
Safety classifier:  0.26 µs/action (10,000 ops in 2.6ms, 5000 flagged)
Win32 cold boot:    6278 ms (one-time startup)
Cursor poll (25x):  p50=0.25 ms · p95=0.37 ms
Privacy window API: 4.13 ms
```

*End-to-end screen-to-action latency = local overhead above (~5 ms) + your selected model's round-trip time.* Run `openskydive bench` to measure your own machine.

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
