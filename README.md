# OpenSkydive

**An open-source, cross-platform, BYOK real-time AI desktop interface** inspired by OpenAI Skydive — built for **Windows, macOS, and Linux**.

Speak or type naturally. OpenSkydive sees your screen, overlays live annotations to guide you step-by-step, or takes over the cursor to get work done across any native or web app — with **Mouse Escape**, **double-tap `Esc`**, and **sensitive-action approvals** built into the core.

Website: **https://aryamthecodebreaker.github.io/openskydive/**

---

## One-Line Terminal Install

### Windows (PowerShell)
```powershell
irm https://aryamthecodebreaker.github.io/openskydive/install.ps1 | iex
```

### macOS & Linux
```bash
curl -fsSL https://aryamthecodebreaker.github.io/openskydive/install.sh | sh
```

Then launch:
```bash
openskydive setup   # Add Gemini, OpenAI, Anthropic, or local Ollama
openskydive         # Launch the floating HUD + click-through screen overlay
openskydive guide   # Start in Guide Mode (visual overlays only — zero OS clicks)
openskydive doctor  # Inspect hardware specs, DPI input bridge, and provider readiness
```

---

## Why OpenSkydive?

- **Cross-Platform From Day One**: Runs natively on **Windows (DPI-v2 aware)**, **macOS**, and **Linux** — no platform lock-in or \$200/mo subscription wall.
- **Zero-Compile OS Input Engine**: Uses a persistent Per-Monitor DPI-v2 `user32.dll` bridge on Windows, Quartz `CoreGraphics` on macOS, and `xdotool` on Linux — no fragile `node-gyp` / C++ toolchain build failures.
- **Guide Mode & Control Mode**: Switch instantaneously between *Guide Mode* (boxes, numbered callouts, curved arrows over any app without moving your mouse) and *Control Mode* (smooth cursor glide, clicks, typing, hotkeys, and scrolling).
- **Multi-Provider BYOK + 100% Local Ollama**:
  - **Google Gemini** (Gemini Live bidirectional WebSocket audio + screen frames, plus Gemini 2.5 Flash vision loop)
  - **OpenAI & OpenAI-Compatible** (GPT-4.1, OpenRouter, Groq, vLLM)
  - **Anthropic Claude** (Claude Sonnet 4 vision)
  - **Ollama Local Vision** (`qwen2.5vl:7b`, `qwen2.5vl:3b`, `llama3.2-vision`)
- **Human-First Safety Controls**:
  - **Mouse Escape**: Physically move your mouse (> 32px) at any moment and OpenSkydive immediately yields control.
  - **Double-Tap `Esc` Kill Switch**: Tap `Esc` twice globally to halt any task and wipe overlays.
  - **Sensitive Action Approval Gate**: Automatically pauses for explicit confirmation before permanent deletes, outbound sends, payments/checkouts, privileged commands, or credential interactions.

---

## Architecture

```text
openskydive/
├── packages/shared/       # Normalized 0..1000 action schemas, safety classifier, prompts & tests
├── apps/desktop/          # Electron floating HUD, click-through transparent overlay, input engine & CLI
├── scripts/               # install.ps1 (Windows) and install.sh (macOS / Linux)
└── web/                   # Interactive landing page & browser desktop simulator (GitHub Pages)
```

---

## Local Development

```bash
pnpm install
pnpm test
pnpm build
pnpm --filter openskydive start
```

---

## Reporting Bugs & Errors

Found an issue or want to request a provider or OS feature? Open a ticket directly on GitHub:
- **Issues & Bug Reports**: https://github.com/aryamthecodebreaker/openskydive/issues/new

---

## License

MIT © 2026 Aryam Goyal & OpenSkydive Contributors
