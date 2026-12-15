#!/usr/bin/env node
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(__dirname, '..');
const require = createRequire(import.meta.url);
const pkg = JSON.parse(fs.readFileSync(path.join(appRoot, 'package.json'), 'utf8'));
const configDir = path.join(os.homedir(), '.openskydive');
const configPath = path.join(configDir, 'config.json');

const args = process.argv.slice(2);
const cmd = args[0];

if (cmd === '--version' || cmd === '-v') {
  console.log(`openskydive v${pkg.version}`);
  process.exit(0);
}

if (cmd === '--help' || cmd === '-h' || cmd === 'help') {
  console.log(`
OpenSkydive v${pkg.version} — Open-source real-time AI desktop interface

Usage:
  openskydive                 Launch OpenSkydive floating HUD + screen overlay
  openskydive guide           Launch in Guide Mode (visual annotations only)
  openskydive control         Launch in Control Mode (live mouse/keyboard control)
  openskydive setup           Open graphical Settings window
  openskydive config          Interactive terminal setup wizard (Gemini/OpenAI/Claude/Ollama)
  openskydive doctor          Verify OS, hardware, DPI input bridge, and provider readiness

Shortcuts:
  Ctrl/Cmd + Shift + Space    Toggle floating HUD bar
  Double-tap Esc              Emergency stop & clear screen overlays
  Move physical mouse         Mouse Escape — instantly take back control

Bugs & issues: https://github.com/aryamthecodebreaker/openskydive/issues/new
`);
  process.exit(0);
}

if (cmd === 'doctor') {
  runDoctor();
  process.exit(0);
}

if (cmd === 'config') {
  await runTerminalConfig();
  process.exit(0);
}

async function runTerminalConfig() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    console.log(`\nOpenSkydive Terminal Setup (v${pkg.version})\n${'─'.repeat(44)}`);
    console.log('Choose your default AI provider:');
    console.log('  1) Google Gemini (recommended — fastest live audio + vision)');
    console.log('  2) OpenAI / OpenAI-Compatible (GPT-4.1 / OpenRouter)');
    console.log('  3) Anthropic Claude (Sonnet 4 vision)');
    console.log('  4) Ollama (100% local private vision)');

    const choice = (await rl.question('\nProvider [1-4] (default 1): ')).trim() || '1';
    let current = {};
    if (fs.existsSync(configPath)) {
      try {
        current = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      } catch {
        current = {};
      }
    }
    const providers = { ...(current.providers ?? {}) };

    if (choice === '2') {
      providers.provider = 'openai';
      providers.openaiApiKey = (await rl.question('OpenAI API Key (sk-...): ')).trim();
      providers.openaiModel = (await rl.question('Model (default gpt-4.1): ')).trim() || 'gpt-4.1';
    } else if (choice === '3') {
      providers.provider = 'anthropic';
      providers.anthropicApiKey = (await rl.question('Anthropic API Key (sk-ant-...): ')).trim();
      providers.anthropicModel =
        (await rl.question('Model (default claude-sonnet-4-20250514): ')).trim() ||
        'claude-sonnet-4-20250514';
    } else if (choice === '4') {
      providers.provider = 'ollama';
      providers.ollamaBaseUrl =
        (await rl.question('Ollama URL (default http://127.0.0.1:11434): ')).trim() ||
        'http://127.0.0.1:11434';
      providers.ollamaModel =
        (await rl.question('Local Vision Model (default qwen2.5vl:3b): ')).trim() || 'qwen2.5vl:3b';
    } else {
      providers.provider = 'gemini';
      providers.geminiApiKey = (await rl.question('Gemini API Key (AIza...): ')).trim();
      providers.geminiModel =
        (await rl.question('Model (default gemini-2.5-flash): ')).trim() || 'gemini-2.5-flash';
    }

    fs.mkdirSync(configDir, { recursive: true });
    fs.writeFileSync(configPath, JSON.stringify({ ...current, providers }, null, 2), {
      encoding: 'utf8',
      mode: 0o600,
    });
    console.log(`\nSaved config to ${configPath}`);
    console.log('Launch anytime with: openskydive\n');
  } finally {
    rl.close();
  }
}

function runDoctor() {
  const totalRamGb = Math.round((os.totalmem() / 1024 ** 3) * 10) / 10;
  const cpus = os.cpus();
  const cpuModel = cpus[0]?.model?.trim() || 'Unknown CPU';

  console.log(`\nOpenSkydive Doctor (v${pkg.version})\n${'─'.repeat(48)}`);
  console.log(`Platform:   ${process.platform} (${os.arch()}) — ${os.release()}`);
  console.log(`Node.js:    ${process.version}`);
  console.log(`CPU:        ${cpuModel} (${cpus.length} threads)`);
  console.log(`RAM:        ${totalRamGb} GB`);

  const recommendedLocal =
    totalRamGb >= 24
      ? 'qwen2.5vl:7b or llama3.2-vision:11b (fast local vision)'
      : totalRamGb >= 12
        ? 'qwen2.5vl:3b (balanced for 12–16 GB RAM) or Gemini 2.5 Flash (<95 MB RAM)'
        : 'Gemini 2.5 Flash cloud API (<95 MB RAM) or qwen2.5vl:3b';
  console.log(`Local recs: ${recommendedLocal}`);

  let electronOk = false;
  try {
    const electronBin = require('electron');
    electronOk = typeof electronBin === 'string' && fs.existsSync(electronBin);
    console.log(`Electron:   ${electronOk ? 'OK' : 'MISSING'} (${electronBin})`);
  } catch {
    console.log('Electron:   MISSING (run pnpm install)');
  }

  const mainJs = path.join(appRoot, 'dist-electron', 'main.cjs');
  const distHtml = path.join(appRoot, 'dist', 'index.html');
  console.log(`App build:  ${fs.existsSync(mainJs) && fs.existsSync(distHtml) ? 'OK' : 'NOT BUILT (run pnpm build)'}`);

  if (process.platform === 'win32') {
    const probe = `Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public static class P { [StructLayout(LayoutKind.Sequential)] public struct PT { public int X; public int Y; } [DllImport("user32.dll")] public static extern bool GetCursorPos(out PT p); [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr f); public static string Run() { try { SetProcessDpiAwarenessContext(new IntPtr(-4)); } catch {} PT p; GetCursorPos(out p); return p.X + "," + p.Y; } }'; [P]::Run()`;
    const started = Date.now();
    const ps = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', probe], {
      encoding: 'utf8',
    });
    const elapsed = Date.now() - started;
    console.log(
      `Input OS:   Windows User32 DPI-v2 bridge (${
        ps.status === 0 ? `OK — live cursor (${ps.stdout.trim()}) in ${elapsed}ms` : 'ERROR'
      })`
    );
  } else if (process.platform === 'darwin') {
    const osa = spawnSync('osascript', ['-e', 'return "ok"'], { encoding: 'utf8' });
    console.log(`Input OS:   macOS Quartz CoreGraphics (${osa.status === 0 ? 'OK' : 'ERROR'})`);
    console.log('Note:       Grant Screen Recording & Accessibility permissions in System Settings.');
  } else {
    const xdo = spawnSync('which', ['xdotool'], { encoding: 'utf8' });
    console.log(`Input OS:   Linux xdotool (${xdo.status === 0 ? 'OK' : 'MISSING — install xdotool'})`);
  }

  let cfg = null;
  if (fs.existsSync(configPath)) {
    try {
      cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    } catch {
      cfg = null;
    }
  }
  const hasGemini = Boolean(process.env.GEMINI_API_KEY || cfg?.providers?.geminiApiKey);
  const hasOpenAi = Boolean(process.env.OPENAI_API_KEY || cfg?.providers?.openaiApiKey);
  const hasAnthropic = Boolean(process.env.ANTHROPIC_API_KEY || cfg?.providers?.anthropicApiKey);
  console.log(`Config:     ${fs.existsSync(configPath) ? configPath : 'Not created yet (run openskydive config or setup)'}`);
  console.log(
    `Providers:  Gemini=${hasGemini ? 'ready' : 'unset'} | OpenAI=${hasOpenAi ? 'ready' : 'unset'} | Anthropic=${hasAnthropic ? 'ready' : 'unset'} | Ollama=local`
  );
  console.log('');
}

let electronPath;
try {
  electronPath = require('electron');
} catch {
  console.error('Electron is not installed yet. Run `pnpm install` inside the OpenSkydive directory.');
  process.exit(1);
}

const mainEntry = path.join(appRoot, 'dist-electron', 'main.cjs');
if (!fs.existsSync(mainEntry)) {
  console.error('OpenSkydive desktop app is not built yet. Run `pnpm build` first.');
  process.exit(1);
}

const forwardArgs = [appRoot];
if (cmd === 'guide' || args.includes('--guide')) forwardArgs.push('--mode=guide');
if (cmd === 'control' || args.includes('--control')) forwardArgs.push('--mode=control');
if (cmd === 'setup' || cmd === 'settings' || args.includes('--settings')) {
  forwardArgs.push('--settings');
}

const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;

const child = spawn(electronPath, forwardArgs, {
  stdio: 'inherit',
  env,
  windowsHide: false,
});

child.on('exit', (code) => {
  process.exit(code ?? 0);
});
