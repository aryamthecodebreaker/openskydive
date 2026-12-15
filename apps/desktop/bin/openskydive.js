#!/usr/bin/env node
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(__dirname, '..');
const require = createRequire(import.meta.url);
const pkg = JSON.parse(fs.readFileSync(path.join(appRoot, 'package.json'), 'utf8'));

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
  openskydive setup           Open provider & safety settings window
  openskydive doctor          Check OS, hardware profile, input backend, and API keys

Shortcuts:
  Ctrl/Cmd + Shift + Space    Toggle floating HUD bar
  Double-tap Esc              Emergency stop & clear screen overlays
  Move physical mouse         Mouse Escape — instantly take back control
`);
  process.exit(0);
}

if (cmd === 'doctor') {
  runDoctor();
  process.exit(0);
}

function runDoctor() {
  const totalRamGb = Math.round((os.totalmem() / 1024 ** 3) * 10) / 10;
  const cpus = os.cpus();
  const cpuModel = cpus[0]?.model?.trim() || 'Unknown CPU';
  const configPath = path.join(os.homedir(), '.openskydive', 'config.json');

  console.log(`\nOpenSkydive Doctor (v${pkg.version})\n${'─'.repeat(44)}`);
  console.log(`Platform:   ${process.platform} (${os.arch()}) — ${os.release()}`);
  console.log(`Node.js:    ${process.version}`);
  console.log(`CPU:        ${cpuModel} (${cpus.length} threads)`);
  console.log(`RAM:        ${totalRamGb} GB`);

  // Hardware-aware local model recommendation
  const recommendedLocal =
    totalRamGb >= 24
      ? 'qwen2.5vl:7b or llama3.2-vision:11b (fast local vision)'
      : totalRamGb >= 12
        ? 'qwen2.5vl:7b or qwen2.5vl:3b (balanced for 12–16 GB RAM)'
        : 'qwen2.5vl:3b (lightweight) or Gemini 2.5 Flash cloud API';
  console.log(`Local recs: ${recommendedLocal}`);

  // Check Electron binary
  let electronOk = false;
  try {
    const electronBin = require('electron');
    electronOk = typeof electronBin === 'string' && fs.existsSync(electronBin);
    console.log(`Electron:   ${electronOk ? 'OK' : 'MISSING'} (${electronBin})`);
  } catch {
    console.log('Electron:   MISSING (run pnpm install)');
  }

  // Check built files
  const mainJs = path.join(appRoot, 'dist-electron', 'main.cjs');
  const distHtml = path.join(appRoot, 'dist', 'index.html');
  console.log(`App build:  ${fs.existsSync(mainJs) && fs.existsSync(distHtml) ? 'OK' : 'NOT BUILT (run pnpm build)'}`);

  // Check OS input backend
  if (process.platform === 'win32') {
    const ps = spawnSync('powershell.exe', ['-NoProfile', '-Command', '$PSVersionTable.PSVersion.ToString()'], {
      encoding: 'utf8',
    });
    console.log(`Input OS:   Windows User32 DPI-v2 bridge (${ps.status === 0 ? 'OK — PS ' + ps.stdout.trim() : 'ERROR'})`);
  } else if (process.platform === 'darwin') {
    const osa = spawnSync('osascript', ['-e', 'return "ok"'], { encoding: 'utf8' });
    console.log(`Input OS:   macOS Quartz CoreGraphics (${osa.status === 0 ? 'OK' : 'ERROR'})`);
    console.log('Note:       Grant Screen Recording & Accessibility permissions in System Settings.');
  } else {
    const xdo = spawnSync('which', ['xdotool'], { encoding: 'utf8' });
    console.log(`Input OS:   Linux xdotool (${xdo.status === 0 ? 'OK' : 'MISSING — install xdotool'})`);
  }

  // Check API keys / config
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
  console.log(`Config:     ${fs.existsSync(configPath) ? configPath : 'Not created yet (run openskydive setup)'}`);
  console.log(
    `Providers:  Gemini=${hasGemini ? 'ready' : 'unset'} | OpenAI=${hasOpenAi ? 'ready' : 'unset'} | Anthropic=${hasAnthropic ? 'ready' : 'unset'} | Ollama=local`
  );
  console.log('');
}

// Launch Electron desktop app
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

// Clean ELECTRON_RUN_AS_NODE if inherited from an IDE or terminal host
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
