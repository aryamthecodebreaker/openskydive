# Security Policy & Threat Model

OpenSkydive controls mouse/keyboard input and reads screen frames. Security and human override guarantees are therefore first-class architecture requirements rather than afterthoughts.

## Built-In Safety Layers

1. **Mouse Escape (`apps/desktop/electron/safety-guard.ts`)**  
   Whenever Control Mode is active, OpenSkydive continuously compares physical cursor coordinates against the last AI-commanded position. Displacing your mouse beyond the configured threshold (default `32px`) immediately aborts the active action queue and yields control back to you.

2. **Global Double-Tap `Esc` Kill Switch**  
   Pressing `Escape` twice within `450ms` aborts execution and clears every on-screen overlay while allowing single `Esc` presses to pass through normally to editors, browsers, and games.

3. **Deterministic Action Classifier (`packages/shared/src/safety.ts`)**  
   Every action is evaluated locally in TypeScript before reaching the OS bridge. Permanent deletes (`rm -rf`, `Remove-Item -Recurse`, `Shift+Delete`), outbound messages/emails, payments/checkouts, privileged commands (`sudo`, `reg delete`, `Alt+F4`), and credential interactions automatically pause and require explicit user approval.

4. **Active Window Privacy Guard**  
   Before capturing a frame, OpenSkydive checks the active foreground window title against `excludedWindowPatterns` (defaulting to `1Password`, `Bitwarden`, `KeePass`, `LastPass`, `Dashlane`, `Windows Security`, `Credential Manager`, and `Keychain Access`). If matched, capture halts immediately so no screenshot is sent to any provider.

5. **Local-Only Credentials & Audit Trail**  
   API keys are stored only in `~/.openskydive/config.json` (mode `0600`) or environment variables and sent directly to your selected provider (or `127.0.0.1:11434` for Ollama). Every action verdict is logged locally to `~/.openskydive/logs/audit.jsonl` without storing raw screenshots or secrets.

## Reporting a Vulnerability or Error

Please open an issue on GitHub:  
https://github.com/aryamthecodebreaker/openskydive/issues/new
