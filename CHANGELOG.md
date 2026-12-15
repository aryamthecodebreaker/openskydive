# Changelog

## v0.2.0 — 2026-12-15
- **Active Window Privacy Guard**: Automatically pauses screen capture and AI control when password managers or security dialogs (`1Password`, `Bitwarden`, `KeePass`, `Windows Security`, `Credential Manager`, `Keychain Access`) are focused.
- **Win32 `SendInput` Unicode Typing**: Replaced brittle `SendKeys` text entry with true Win32 `KEYEVENTF_UNICODE` events + Per-Monitor DPI Awareness v2.
- **Full macOS & Linux Parity**: Added interpolated `drag` and native `hotkey` dispatch on macOS (Quartz / System Events) and Linux (`xdotool`).
- **System Tray & Multi-Monitor**: Added system tray controls, active-display cursor tracking, and automatic overlay bounds syncing.
- **Live Provider Health Check & Ollama Auto-Discovery**: Test Gemini, OpenAI, Anthropic, and local Ollama directly inside Settings, with clickable auto-discovered Ollama model pills.
- **Zero-API-Key Overlay Demo**: Test click-through boxes, curved arrows, callouts, ripples, and double-tap `Esc` immediately from the HUD or tray.
- **Local Audit Trail**: Logs safety verdicts and actions (never screenshots or keys) to `~/.openskydive/logs/audit.jsonl`.
- **Interactive CLI Config Wizard**: Added `openskydive config` and live Windows DPI-v2 cursor probing in `openskydive doctor`.
- **CI & Social Preview**: Added GitHub Actions CI (`windows-latest` + `ubuntu-latest`), `SECURITY.md`, `CONTRIBUTING.md`, SVG favicon, and `1200×630` Open Graph preview card.

## v0.1.0 — 2026-12-15
- Initial open-source release of OpenSkydive desktop app, one-line installers (`install.ps1` / `install.sh`), and interactive marketing website.
