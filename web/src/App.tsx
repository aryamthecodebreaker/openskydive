import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Code2,
  Copy,
  Github,
  Terminal,
} from 'lucide-react';
import { DesktopSimulator } from './components/DesktopSimulator';
import { SafetyLab } from './components/SafetyLab';

const REPO_URL = 'https://github.com/aryamthecodebreaker/openskydive';
const SITE_BASE = 'https://openskydive.aryam.me';

const INSTALL_COMMANDS = {
  windows: `irm ${SITE_BASE}/install.ps1 | iex`,
  unix: `curl -fsSL ${SITE_BASE}/install.sh | sh`,
};

const INSTALL_PREVIEW = {
  windows: `# Installs to %LOCALAPPDATA%\\openskydive (no admin required)
# 1. Verifies git, Node.js LTS, and pnpm
# 2. Clones github.com/aryamthecodebreaker/openskydive
# 3. Builds @openskydive/shared + desktop app (zero C++ native compiles)
# 4. Adds openskydive.cmd shim to your User PATH & runs openskydive doctor`,
  unix: `# Installs to ~/.openskydive/repo and shims ~/.local/bin/openskydive
# 1. Verifies git, Node.js, pnpm (and xdotool note on Linux)
# 2. Clones github.com/aryamthecodebreaker/openskydive
# 3. Builds desktop app (macOS Quartz CoreGraphics / Linux xdotool)
# 4. Runs openskydive doctor to confirm permissions & hardware profile`,
};

const PIPELINE_STAGES = [
  {
    step: 'Capture',
    title: 'Active-display diff frames',
    body: 'Captures the monitor under your cursor at 1024px JPEG (~45 KB), SHA-1 hashes frame deltas, and idles at ~0% CPU when nothing changes.',
    file: 'apps/desktop/electron/screen-capture.ts',
  },
  {
    step: 'Reason',
    title: 'Live 4 FPS diff or BYOK vision',
    body: 'Streams PCM16 mic audio + adaptive 4 FPS diff-gated frames over Gemini Live WebSocket, or runs single-step JSON vision turns on OpenAI, Claude, or local Ollama.',
    file: 'apps/desktop/electron/providers/gemini-provider.ts',
  },
  {
    step: 'Guard',
    title: 'Deterministic local gate',
    body: 'Enforces Guide Mode lock, blocks destructive/outbound/payment commands for confirmation, and monitors physical mouse displacement for Mouse Escape.',
    file: 'packages/shared/src/safety.ts',
  },
  {
    step: 'Act',
    title: 'Zero-compile OS input bridge',
    body: 'Persistent Win32 user32.dll SendInput Unicode + Per-Monitor DPI-v2 on Windows, Quartz CoreGraphics on macOS, and xdotool on Linux.',
    file: 'apps/desktop/electron/input-controller.ts',
  },
];

export function App() {
  const defaultOs = useMemo<'windows' | 'unix'>(() => {
    if (typeof navigator !== 'undefined' && /win/i.test(navigator.userAgent)) {
      return 'windows';
    }
    return 'unix';
  }, []);

  const [osTab, setOsTab] = useState<'windows' | 'unix'>(defaultOs);
  const [copied, setCopied] = useState(false);
  const [inspectScript, setInspectScript] = useState(false);

  const activeCmd = INSTALL_COMMANDS[osTab];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeCmd);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div>
      <header className="site-header">
        <div className="container header-inner">
          <a href="#" className="brand">
            <span className="brand-mark" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path
                  d="M3 10.5C3 6.2 7 3 12 3s9 3.2 9 7.5c-2.6-1.4-5.7-2-9-2s-6.4.6-9 2Z"
                  fill="#38BDF8"
                />
                <path
                  d="M6.5 10.5L12 20.5L17.5 10.5"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span>OpenSkydive</span>
          </a>

          <nav className="nav-links" aria-label="Primary">
            <a href="#simulator">Simulator</a>
            <a href="#pipeline">Pipeline</a>
            <a href="#safety">Safety</a>
            <a href="#providers">Providers</a>
          </nav>

          <div className="header-actions">
            <a href={REPO_URL} target="_blank" rel="noreferrer" className="btn btn-secondary">
              <Github size={15} />
              <span>GitHub</span>
            </a>
            <a href="#install" className="btn btn-primary">
              <Terminal size={14} />
              <span>
                <span className="hide-xs">One-Line </span>Install
              </span>
            </a>
          </div>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="container">
            <div className="hero-top">
              <h1 className="hero-title">
                Use your computer at the{' '}
                <span className="serif-accent">speed of thought.</span>
              </h1>

              <p className="hero-sub">
                <strong>Your computer. Your AI. Your rules.</strong> The MIT open-source alternative
                to OpenAI Skydive for Windows, macOS, and Linux — project click-through visual
                guides or control any app with Gemini Live, OpenAI, Claude, or 100% local Ollama.
              </p>

              {/* OS-aware one-line installer */}
              <div className="install-box" id="install">
                <div className="install-bar-head">
                  <div className="os-tabs" role="tablist" aria-label="Operating system installer">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={osTab === 'windows'}
                      className={`os-tab ${osTab === 'windows' ? 'active' : ''}`}
                      onClick={() => setOsTab('windows')}
                    >
                      Windows PowerShell
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={osTab === 'unix'}
                      className={`os-tab ${osTab === 'unix' ? 'active' : ''}`}
                      onClick={() => setOsTab('unix')}
                    >
                      macOS &amp; Linux
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setInspectScript((v) => !v)}
                    className="mono"
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: '#94a3b8',
                      fontSize: 11.5,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                    }}
                  >
                    <Code2 size={13} />
                    {inspectScript ? 'Hide script summary' : 'Inspect what it runs'}
                  </button>
                </div>

                <div className="install-cmd-row">
                  <code className="install-cmd-code mono">
                    <span className="prompt-sigil">{osTab === 'windows' ? 'PS>' : '$'}</span>
                    {activeCmd}
                  </code>
                  <button type="button" className="copy-btn" onClick={handleCopy}>
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>

                {inspectScript && (
                  <pre className="script-preview mono">{INSTALL_PREVIEW[osTab]}</pre>
                )}

                <div className="install-meta">
                  <span>
                    Then run <code className="mono" style={{ color: '#e2e8f0' }}>openskydive config</code>{' '}
                    and <code className="mono" style={{ color: '#e2e8f0' }}>openskydive</code>
                  </span>
                  <span>MIT license · Zero C++ build tools · Works on 8 GB+ laptops</span>
                </div>
              </div>
            </div>

            {/* Signature centerpiece: interactive live desktop simulator */}
            <DesktopSimulator />
          </div>
        </section>

        {/* Architectural Pipeline (hairline-divided editorial rail, zero generic cards) */}
        <section className="section" id="pipeline">
          <div className="container">
            <div className="section-head">
              <h2 className="section-title">
                Auditable from screen frame to native OS click — on Windows today.
              </h2>
              <p className="section-desc">
                Every stage is plain TypeScript you can read in minutes. No opaque cloud proxy, no
                brittle native C++ node-gyp builds, and no platform waitlist.
              </p>
            </div>

            <div className="pipeline-rail">
              {PIPELINE_STAGES.map((stage, i) => (
                <article key={stage.step} className="pipeline-stage">
                  <span className="stage-index mono tabular">
                    0{i + 1} · {stage.step}
                  </span>
                  <h3 className="stage-title">{stage.title}</h3>
                  <p className="stage-body">{stage.body}</p>
                  <a
                    href={`${REPO_URL}/blob/main/${stage.file}`}
                    target="_blank"
                    rel="noreferrer"
                    className="stage-link mono"
                  >
                    <span>{stage.file.split('/').slice(-1)[0]}</span>
                    <ArrowUpRight size={13} />
                  </a>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Interactive Safety Section */}
        <section className="section" id="safety">
          <div className="container">
            <div className="section-head">
              <h2 className="section-title">You always keep your hand on the wheel.</h2>
              <p className="section-desc">
                Guardrails live in deterministic local code before any mouse or keyboard event
                reaches your OS. Test both override mechanisms live right here.
              </p>
            </div>

            <SafetyLab />

            <div className="telemetry-ledger">
              <div className="ledger-item">
                <span className="ledger-metric mono tabular">32 px</span>
                <span className="ledger-label">Mouse Escape threshold</span>
                <p className="ledger-desc">
                  Nudge your physical mouse past 32px while Control Mode is acting and OpenSkydive
                  immediately aborts its queue and yields control back to you.
                </p>
              </div>
              <div className="ledger-item">
                <span className="ledger-metric mono tabular">450 ms</span>
                <span className="ledger-label">Global Double-Tap Esc window</span>
                <p className="ledger-desc">
                  Single Escape works normally inside your editor or games. Two quick taps halt the
                  active session and wipe every screen annotation.
                </p>
              </div>
              <div className="ledger-item">
                <span className="ledger-metric mono tabular">0600</span>
                <span className="ledger-label">Local-only key storage</span>
                <p className="ledger-desc">
                  BYOK keys stay in <span className="mono">~/.openskydive/config.json</span> or
                  environment variables with zero telemetry or middleman servers.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Multi-provider & Hardware Specs Section */}
        <section className="section" id="providers">
          <div className="container">
            <div className="section-head">
              <h2 className="section-title">
                Runs on an 8th-gen Intel ultrabook — or a local GPU rig.
              </h2>
              <p className="section-desc">
                Use sub-second cloud vision with under 95 MB of local RAM on everyday laptops, or
                point directly at Ollama on localhost for completely offline desktop control.
              </p>
            </div>

            <div className="spec-table-wrap">
              <table className="spec-table">
                <thead>
                  <tr>
                    <th>Provider</th>
                    <th>Transport</th>
                    <th>Default Model</th>
                    <th>Local RAM</th>
                    <th>Best Fit</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>Google Gemini</strong></td>
                    <td className="mono">Live WebSocket + REST</td>
                    <td className="mono">gemini-2.5-flash</td>
                    <td className="mono tabular">&lt; 95 MB</td>
                    <td>Lowest latency live voice + screen streaming on any laptop</td>
                  </tr>
                  <tr>
                    <td><strong>OpenAI / Compatible</strong></td>
                    <td className="mono">Vision JSON API</td>
                    <td className="mono">gpt-4.1 / OpenRouter</td>
                    <td className="mono tabular">&lt; 95 MB</td>
                    <td>Drop-in OpenAI, OpenRouter, Groq, or self-hosted vLLM</td>
                  </tr>
                  <tr>
                    <td><strong>Anthropic Claude</strong></td>
                    <td className="mono">Messages Vision API</td>
                    <td className="mono">claude-sonnet-4</td>
                    <td className="mono tabular">&lt; 95 MB</td>
                    <td>Multi-step UI reasoning and dense interface precision</td>
                  </tr>
                  <tr>
                    <td><strong>Ollama (100% Local)</strong></td>
                    <td className="mono">127.0.0.1:11434</td>
                    <td className="mono">qwen2.5vl:3b / 7b</td>
                    <td className="mono tabular">~2.5 GB / 6 GB</td>
                    <td>Zero-cloud private desktop automation on 16 GB+ machines</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="doctor-showcase">
              <div>
                <h3 style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-0.025em', marginBottom: 10 }}>
                  Verify your machine in one command
                </h3>
                <p style={{ fontSize: 14.5, lineHeight: 1.65, color: '#94a3b8', marginBottom: 18 }}>
                  <code className="mono" style={{ color: '#7dd3fc' }}>openskydive doctor</code>{' '}
                  inspects your CPU, RAM, Electron build, and runs a live probe against the native
                  Windows DPI-v2 / macOS Quartz / Linux xdotool bridge before your first session.
                </p>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <a
                    href={REPO_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="btn"
                    style={{ background: '#38bdf8', color: '#061019' }}
                  >
                    <Github size={15} />
                    <span>Star on GitHub</span>
                  </a>
                  <a
                    href={`${REPO_URL}/issues/new`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn"
                    style={{
                      background: 'rgba(255,255,255,0.08)',
                      color: '#f8fafc',
                      borderColor: 'rgba(255,255,255,0.16)',
                    }}
                  >
                    <span>Report an Issue</span>
                  </a>
                </div>
              </div>

              <pre className="doctor-pre mono tabular">{`$ openskydive bench

Host:               Windows 11 · Intel i5-8350U · 15.8 GB RAM
Safety classifier:  0.26 µs/action (10,000 ops in 2.6ms)
Win32 DPI-v2 poll:  p50 = 0.25 ms · p95 = 0.37 ms
Privacy window API: 4.13 ms (blocks 1Password / Bitwarden)
Total local guard:  ~5 ms + your chosen model RTT`}</pre>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <div>
            <strong>OpenSkydive</strong> — Independent MIT open-source project. Not affiliated with
            OpenAI.
          </div>
          <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
            <a href={REPO_URL} target="_blank" rel="noreferrer">GitHub Repository</a>
            <a href={`${REPO_URL}/issues/new`} target="_blank" rel="noreferrer">Report an Error / Issue</a>
            <a href={`${SITE_BASE}/install.ps1`} target="_blank" rel="noreferrer">install.ps1</a>
            <a href={`${SITE_BASE}/install.sh`} target="_blank" rel="noreferrer">install.sh</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
