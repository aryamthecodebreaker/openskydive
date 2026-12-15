import React, { useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Cpu,
  Eye,
  Github,
  Layers,
  Mic,
  Monitor,
  Shield,
  Terminal,
  Zap,
} from 'lucide-react';
import { DesktopSimulator } from './components/DesktopSimulator';
import { SafetyLab } from './components/SafetyLab';

const REPO_URL = 'https://github.com/aryamthecodebreaker/openskydive';
const PAGES_BASE = 'https://aryamthecodebreaker.github.io/openskydive';

const INSTALL_COMMANDS = {
  windows: `irm ${PAGES_BASE}/install.ps1 | iex`,
  unix: `curl -fsSL ${PAGES_BASE}/install.sh | sh`,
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
            <a href="#simulator">Live Simulator</a>
            <a href="#safety">Safety Controls</a>
            <a href="#providers">Providers &amp; Specs</a>
            <a href="#install">Install</a>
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
              <div className="eyebrow">
                <span className="eyebrow-dot" />
                <span>MIT Open Source · Windows, macOS &amp; Linux · Zero subscription lock-in</span>
              </div>

              <h1 className="hero-title">
                Use your computer at the{' '}
                <span className="serif-accent">speed of thought.</span>
              </h1>

              <p className="hero-sub">
                The open-source alternative to OpenAI Skydive. Speak or type naturally — OpenSkydive
                sees your screen, overlays live visual guides, or controls any desktop app with your
                own Gemini, OpenAI, Claude, or local Ollama model.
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
                    Then run <code className="mono" style={{ color: '#e2e8f0' }}>openskydive setup</code>{' '}
                    &amp; <code className="mono" style={{ color: '#e2e8f0' }}>openskydive</code>
                  </span>
                  <span>Zero C++ build tools required · Works on 8 GB+ laptops</span>
                </div>
              </div>
            </div>

            {/* Signature centerpiece: real interactive desktop simulator */}
            <DesktopSimulator />
          </div>
        </section>

        {/* Core Capabilities */}
        <section className="section">
          <div className="container">
            <div className="section-head">
              <div className="section-kicker">Architecture</div>
              <h2 className="section-title">Everything Skydive promised — open, auditable, and on Windows today.</h2>
              <p className="section-desc">
                Built with Electron for pixel-crisp transparent click-through overlays, paired with a
                zero-compile native OS input bridge so installation takes seconds instead of wrestling
                with C++ toolchains.
              </p>
            </div>

            <div className="grid-3">
              <article className="card">
                <Eye size={20} color="#059669" />
                <h3 className="card-title">Guide Mode &amp; Control Mode</h3>
                <p className="card-text">
                  Need a software tutor instead of a robot taking your mouse? Flip to Guide Mode to
                  project numbered boxes, curved arrows, and callout cards straight onto any app
                  while keeping OS input completely locked off.
                </p>
              </article>

              <article className="card">
                <Mic size={20} color="#0284c7" />
                <h3 className="card-title">Seamless Voice + Text Barge-In</h3>
                <p className="card-text">
                  Speak naturally or type mid-task. Submitting a new thought immediately aborts the
                  current turn and steers to your updated direction — plus native Gemini Live
                  bidirectional WebSocket streaming when mic is active.
                </p>
              </article>

              <article className="card">
                <Monitor size={20} color="#0b0f17" />
                <h3 className="card-title">Per-Monitor DPI-v2 Windows Engine</h3>
                <p className="card-text">
                  Uses a persistent inline C# <span className="mono">user32.dll</span> bridge with{' '}
                  <span className="mono">SetProcessDpiAwarenessContext(-4)</span> on Windows, Quartz
                  CoreGraphics on macOS, and <span className="mono">xdotool</span> on Linux for exact
                  coordinates at 125%, 150%, and 200% scaling.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* Interactive Safety Section */}
        <section className="section" id="safety">
          <div className="container">
            <div className="section-head">
              <div className="section-kicker">Human-First Safety</div>
              <h2 className="section-title">You always keep your hand on the wheel.</h2>
              <p className="section-desc">
                Safety guardrails are enforced in deterministic TypeScript before any OS event fires —
                never left to prompt wishes alone. Test both live mechanisms right below.
              </p>
            </div>

            <SafetyLab />

            <div className="grid-3" style={{ marginTop: 20 }}>
              <div className="card">
                <Shield size={18} color="#d97706" />
                <h3 className="card-title">Mouse Escape</h3>
                <p className="card-text">
                  While Control Mode is active, OpenSkydive compares real cursor coordinates against
                  the AI&apos;s expected position. Nudge your physical mouse past 32px and control
                  returns to you instantly.
                </p>
              </div>
              <div className="card">
                <Zap size={18} color="#0284c7" />
                <h3 className="card-title">Adaptive Frame Diffing</h3>
                <p className="card-text">
                  Captures primary display frames at 1024px JPEG (~45 KB), hashes pixel changes, and
                  sleeps at ~0% idle CPU so thin-and-light laptops stay cool and quiet.
                </p>
              </div>
              <div className="card">
                <Layers size={18} color="#059669" />
                <h3 className="card-title">Local-Only Config &amp; Keys</h3>
                <p className="card-text">
                  API keys live in <span className="mono">~/.openskydive/config.json</span> (mode{' '}
                  <span className="mono">0600</span>) or environment variables. Zero telemetry, zero
                  proxy servers, 100% MIT source.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Multi-provider & Hardware Specs Section */}
        <section className="section" id="providers">
          <div className="container">
            <div className="section-head">
              <div className="section-kicker">BYOK &amp; Everyday Hardware</div>
              <h2 className="section-title">Runs on an 8th-gen Intel ultrabook — or a local GPU rig.</h2>
              <p className="section-desc">
                Whether you&apos;re on a 16 GB Windows laptop with integrated graphics or a 64 GB
                workstation running local Ollama vision models, pick the provider that fits your
                speed and privacy budget.
              </p>
            </div>

            <div className="spec-table-wrap">
              <table className="spec-table">
                <thead>
                  <tr>
                    <th>Provider</th>
                    <th>Transport</th>
                    <th>Recommended Model</th>
                    <th>Local RAM Footprint</th>
                    <th>Best For</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>Google Gemini</strong></td>
                    <td className="mono">Live WebSocket + REST</td>
                    <td className="mono">gemini-2.5-flash</td>
                    <td className="mono">&lt; 95 MB</td>
                    <td>Fastest voice + live screen streaming on any laptop</td>
                  </tr>
                  <tr>
                    <td><strong>OpenAI / Compatible</strong></td>
                    <td className="mono">Vision JSON API</td>
                    <td className="mono">gpt-4.1 / OpenRouter</td>
                    <td className="mono">&lt; 95 MB</td>
                    <td>Drop-in OpenAI, OpenRouter, Groq, or vLLM endpoints</td>
                  </tr>
                  <tr>
                    <td><strong>Anthropic Claude</strong></td>
                    <td className="mono">Messages Vision API</td>
                    <td className="mono">claude-sonnet-4</td>
                    <td className="mono">&lt; 95 MB</td>
                    <td>Complex multi-step UI reasoning &amp; precision clicks</td>
                  </tr>
                  <tr>
                    <td><strong>Ollama (100% Local)</strong></td>
                    <td className="mono">127.0.0.1:11434</td>
                    <td className="mono">qwen2.5vl:3b / 7b</td>
                    <td className="mono">~2.5 GB (3B) / 6 GB (7B)</td>
                    <td>Fully offline, zero-cloud privacy on 16 GB+ machines</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="card card-dark" style={{ marginTop: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 18 }}>
              <div style={{ maxWidth: 640 }}>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: '#38bdf8', fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>
                  <Cpu size={15} /> BUILT-IN HARDWARE DIAGNOSTICS
                </div>
                <h3 style={{ fontSize: 20, fontWeight: 700, marginBottom: 6 }}>
                  Run <code className="mono" style={{ color: '#7dd3fc' }}>openskydive doctor</code> anytime
                </h3>
                <p className="card-text">
                  Inspects your CPU threads, total RAM, Electron runtime, Windows DPI-v2 / macOS
                  Quartz / Linux xdotool bridge, and suggests the right local or cloud model for your
                  exact machine.
                </p>
              </div>
              <a href={REPO_URL} target="_blank" rel="noreferrer" className="btn" style={{ background: '#38bdf8', color: '#061019' }}>
                <Github size={15} />
                <span>Star &amp; Fork on GitHub</span>
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <div>
            <strong>OpenSkydive</strong> — Independent open-source project under MIT License. Not
            affiliated with OpenAI.
          </div>
          <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
            <a href={REPO_URL} target="_blank" rel="noreferrer">GitHub Repository</a>
            <a href={`${REPO_URL}/issues/new`} target="_blank" rel="noreferrer">Report an Error / Issue</a>
            <a href={`${PAGES_BASE}/install.ps1`} target="_blank" rel="noreferrer">install.ps1</a>
            <a href={`${PAGES_BASE}/install.sh`} target="_blank" rel="noreferrer">install.sh</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
