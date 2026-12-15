import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Check,
  Eye,
  Hand,
  MousePointerClick,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';

type SimMode = 'control' | 'guide';
type TargetKey = 'hero-layer' | 'scale-2x' | 'export-btn' | 'release-card' | 'send-email' | 'dpi-card';

interface Scenario {
  id: string;
  label: string;
  prompt: string;
  requiresApproval?: boolean;
  approvalReason?: string;
  steps: Array<{
    caption: string;
    target: TargetKey;
    tag: string;
    step: number;
    cursor: { x: number; y: number };
    click?: boolean;
  }>;
}

const SCENARIOS: Scenario[] = [
  {
    id: 'export',
    label: 'Export PNG 2×',
    prompt: 'Select the Hero Card layer and export it at 2x PNG',
    steps: [
      {
        caption: 'Spotted "Hero Card" in Layers panel',
        target: 'hero-layer',
        tag: 'Select Hero Card',
        step: 1,
        cursor: { x: 14, y: 34 },
        click: true,
      },
      {
        caption: 'Setting export scale to 2x PNG',
        target: 'scale-2x',
        tag: 'Set 2x PNG',
        step: 2,
        cursor: { x: 86, y: 34 },
        click: true,
      },
      {
        caption: 'Clicking Export Asset — saved to ~/Exports',
        target: 'export-btn',
        tag: 'Export Asset',
        step: 3,
        cursor: { x: 86, y: 48 },
        click: true,
      },
    ],
  },
  {
    id: 'ship',
    label: 'Send release note',
    prompt: 'Draft changelog summary and send email to engineering',
    requiresApproval: true,
    approvalReason: 'Outbound message detected — Send email to engineering@team.dev',
    steps: [
      {
        caption: 'Reading draft release notes in workspace',
        target: 'release-card',
        tag: 'Verify v0.2.1 notes',
        step: 1,
        cursor: { x: 48, y: 34 },
      },
      {
        caption: 'Paused before outbound send — awaiting your approval',
        target: 'send-email',
        tag: 'Send email (Guarded)',
        step: 2,
        cursor: { x: 64, y: 58 },
        click: true,
      },
    ],
  },
  {
    id: 'guide-shortcuts',
    label: 'Guide me through DPI',
    prompt: 'Show me where Per-Monitor DPI scaling lives without clicking',
    steps: [
      {
        caption: 'Placed visual callouts — zero mouse movement in Guide Mode',
        target: 'dpi-card',
        tag: 'DPI-v2 Scaling Active',
        step: 1,
        cursor: { x: 42, y: 56 },
      },
    ],
  },
];

const RISKY_PROMPT_RE = /\b(rm\s+-rf|delete|remove|format|send|email|publish|pay|checkout|buy|sudo|password)\b/i;

export function DesktopSimulator() {
  const [scenario, setScenario] = useState<Scenario>(SCENARIOS[0]);
  const [mode, setMode] = useState<SimMode>('control');
  const [stepIdx, setStepIdx] = useState(0);
  const [status, setStatus] = useState<'running' | 'guiding' | 'paused_human' | 'approval' | 'done'>('running');
  const [rippleKey, setRippleKey] = useState(0);
  const [humanTakeoverMs, setHumanTakeoverMs] = useState<number | null>(null);
  const [customInput, setCustomInput] = useState('');
  const lastMoveRef = useRef<{ x: number; y: number } | null>(null);

  const currentStep = scenario.steps[Math.min(stepIdx, scenario.steps.length - 1)];

  const restart = (nextScenario: Scenario = scenario, nextMode: SimMode = mode) => {
    setScenario(nextScenario);
    setMode(nextMode);
    setStepIdx(0);
    setHumanTakeoverMs(null);
    lastMoveRef.current = null;
    setStatus(nextMode === 'guide' ? 'guiding' : 'running');
  };

  const handleCustomPrompt = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customInput.trim();
    if (!trimmed) return;
    setCustomInput('');

    const risky = RISKY_PROMPT_RE.test(trimmed);
    const wantsGuide = /\b(guide|show|where|explain|annotate)\b/i.test(trimmed) || mode === 'guide';

    const dynamicScenario: Scenario = {
      id: `custom-${Date.now()}`,
      label: 'Custom',
      prompt: trimmed,
      requiresApproval: risky && !wantsGuide,
      approvalReason: risky ? `Sensitive instruction flagged locally: "${trimmed}"` : undefined,
      steps: [
        {
          caption: wantsGuide
            ? `Guide overlay placed for: "${trimmed}"`
            : risky
              ? `Safety gate paused before executing: "${trimmed}"`
              : `Executing: "${trimmed}"`,
          target: risky ? 'send-email' : wantsGuide ? 'dpi-card' : 'release-card',
          tag: risky ? 'Approval required' : wantsGuide ? 'Visual guide' : 'Target matched',
          step: 1,
          cursor: { x: risky ? 64 : 48, y: risky ? 58 : 34 },
          click: !wantsGuide,
        },
      ],
    };

    restart(dynamicScenario, wantsGuide ? 'guide' : 'control');
  };

  useEffect(() => {
    if (mode === 'guide') {
      setStatus('guiding');
      return;
    }
    if (status !== 'running') return;

    const timer = window.setTimeout(() => {
      if (currentStep.click) {
        setRippleKey((k) => k + 1);
      }

      if (scenario.requiresApproval && stepIdx === scenario.steps.length - 1) {
        setStatus('approval');
        return;
      }

      if (stepIdx < scenario.steps.length - 1) {
        setStepIdx((i) => i + 1);
      } else {
        setStatus('done');
      }
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [mode, status, stepIdx, scenario, currentStep.click]);

  const triggerMouseEscape = () => {
    if (mode !== 'control' || status !== 'running') return;
    setHumanTakeoverMs(12);
    setStatus('paused_human');
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mode !== 'control' || status !== 'running') return;
    const prev = lastMoveRef.current;
    const cur = { x: e.clientX, y: e.clientY };
    lastMoveRef.current = cur;
    if (!prev) return;
    if (Math.hypot(cur.x - prev.x, cur.y - prev.y) > 14) {
      triggerMouseEscape();
    }
  };

  const getStepForTarget = (key: TargetKey) => {
    if (mode === 'guide') {
      return scenario.steps.find((s) => s.target === key) ?? null;
    }
    return currentStep.target === key ? currentStep : null;
  };

  const ringClass = (key: TargetKey) => {
    const match = getStepForTarget(key);
    if (!match) return 'target-ring';
    if (status === 'paused_human' || status === 'approval') return 'target-ring active-paused';
    return mode === 'guide' ? 'target-ring active-guide' : 'target-ring active-control';
  };

  const renderTag = (key: TargetKey) => {
    const match = getStepForTarget(key);
    if (!match) return null;
    const variant =
      status === 'paused_human' || status === 'approval'
        ? 'paused'
        : mode === 'guide'
          ? 'guide'
          : '';
    return (
      <span className={`anchored-tag ${variant}`}>
        {mode === 'guide' ? (
          <span
            style={{
              width: 15,
              height: 15,
              borderRadius: 999,
              background: '#059669',
              display: 'inline-grid',
              placeItems: 'center',
              fontSize: 10,
            }}
          >
            {match.step}
          </span>
        ) : null}
        {match.tag}
      </span>
    );
  };

  const auraClass =
    status === 'paused_human' || status === 'approval'
      ? 'paused'
      : mode === 'guide'
        ? 'guide'
        : status === 'running'
          ? 'control'
          : '';

  return (
    <div className="sim-wrapper" id="simulator">
      <div className="sim-controls-strip">
        <div className="scenario-pills" role="tablist" aria-label="Simulator scenarios">
          {SCENARIOS.map((sc) => (
            <button
              key={sc.id}
              type="button"
              role="tab"
              aria-selected={sc.id === scenario.id}
              className={`scenario-pill ${sc.id === scenario.id ? 'active' : ''}`}
              onClick={() => restart(sc, sc.id === 'guide-shortcuts' ? 'guide' : mode)}
            >
              {sc.label}
            </button>
          ))}
        </div>

        <div className="sim-hint">
          <Hand size={14} color="#b45309" />
          <span>
            {mode === 'control' && status === 'running'
              ? 'Move your mouse (or tap) inside the desktop to trigger Mouse Escape'
              : mode === 'guide'
                ? 'Guide Mode overlays arrows and boxes with OS input locked off'
                : 'Type any prompt below or switch scenarios to test the safety gate'}
          </span>
        </div>
      </div>

      <div
        className="desktop-stage"
        onPointerMove={handlePointerMove}
        onClick={() => {
          if (status === 'running' && mode === 'control') triggerMouseEscape();
        }}
      >
        <div className={`desktop-aura ${auraClass}`} />

        <div className="desktop-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
            <div className="desktop-dots" style={{ flexShrink: 0 }}>
              <span />
              <span />
              <span />
            </div>
            <span
              className="mono"
              style={{
                fontSize: 11.5,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              <span className="hide-xs">Interactive </span>Desktop <span className="hide-xs">· Windows 11 / macOS / Linux</span>
            </span>
          </div>
          <div
            className="mono tabular"
            style={{
              fontSize: 11,
              flexShrink: 0,
              whiteSpace: 'nowrap',
              color: status === 'paused_human' ? '#fbbf24' : '#7dd3fc',
            }}
          >
            {status === 'paused_human'
              ? `HUMAN TAKEOVER (${humanTakeoverMs}ms)`
              : status === 'approval'
                ? 'SAFETY GATE PAUSED'
                : mode === 'guide'
                  ? 'GUIDE OVERLAY'
                  : status === 'done'
                    ? 'TASK COMPLETE'
                    : 'CONTROL ACTIVE'}
          </div>
        </div>

        <div className="mock-workspace">
          <aside className="mock-sidebar" aria-hidden="true">
            <div className="mock-label">Workspace Layers</div>
            <div className="mock-layer">Frame / Launch Deck</div>
            <div className={`mock-layer selected ${ringClass('hero-layer')}`}>
              {renderTag('hero-layer')}
              <span>Hero Card</span>
              <span className="mono tabular" style={{ fontSize: 10.5 }}>2x</span>
            </div>
            <div className="mock-layer">HUD Overlay Spec</div>
            <div className="mock-layer">Safety Callout</div>
            <div className="mock-label" style={{ marginTop: 12 }}>Overhead</div>
            <div className="mock-layer" style={{ fontSize: 11.5, color: '#94a3b8' }}>
              <span>Cloud Mode RAM</span>
              <span className="mono tabular" style={{ color: '#34d399' }}>84 MB</span>
            </div>
          </aside>

          <div className="mock-center">
            <div className={`mock-panel ${ringClass('release-card')}`}>
              {renderTag('release-card')}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 8 }}>
                <span className="mono" style={{ fontSize: 11.5, color: '#7dd3fc' }}>
                  release-v0.2.1.md
                </span>
                <span
                  className="mono"
                  style={{
                    fontSize: 11,
                    padding: '2px 8px',
                    borderRadius: 999,
                    background: 'rgba(52, 211, 153, 0.14)',
                    color: '#6ee7b7',
                    whiteSpace: 'nowrap',
                  }}
                >
                  MIT Open Source
                </span>
              </div>
              <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 6 }}>
                OpenSkydive Desktop v0.2.1
              </div>
              <p style={{ fontSize: 13, lineHeight: 1.55, color: '#94a3b8' }}>
                Real-time vision + voice desktop co-pilot with Per-Monitor DPI-v2 Windows bridge,
                click-through overlay canvas, Mouse Escape, and multi-provider BYOK.
              </p>
            </div>

            <div
              className={`mock-panel ${ringClass('dpi-card')}`}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 14,
                flexWrap: 'wrap',
              }}
            >
              {renderTag('dpi-card')}
              <div style={{ flex: 1, minWidth: 190 }}>
                <div style={{ fontSize: 13.5, fontWeight: 600 }}>Per-Monitor DPI-v2 Precision</div>
                <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
                  Normalized 0..1000 coordinates stay exact at 100%, 125%, 150%, and 200% scaling.
                </div>
              </div>
              <span
                className={`mono ${ringClass('send-email')}`}
                style={{
                  fontSize: 12,
                  padding: '7px 13px',
                  borderRadius: 9,
                  background: 'rgba(56, 189, 248, 0.14)',
                  border: '1px solid rgba(56, 189, 248, 0.4)',
                  color: '#bae6fd',
                  whiteSpace: 'nowrap',
                }}
              >
                {renderTag('send-email')}
                Send email
              </span>
            </div>
          </div>

          <aside className="mock-inspector" aria-hidden="true">
            <div className="mock-label">Export Inspector</div>
            <div className="mock-inspector-btn">
              <span>Format</span>
              <span className="mono">PNG</span>
            </div>
            <div className={`mock-inspector-btn ${stepIdx >= 1 ? 'accent' : ''} ${ringClass('scale-2x')}`}>
              {renderTag('scale-2x')}
              <span>Scale</span>
              <span className="mono">2x Retina</span>
            </div>
            <div className={`mock-inspector-btn ${stepIdx >= 2 ? 'accent' : ''} ${ringClass('export-btn')}`}>
              {renderTag('export-btn')}
              <span>Export Asset</span>
              <span className="mono">⌘E</span>
            </div>
          </aside>
        </div>

        {/* Live AI ghost cursor indicator (desktop Control Mode) */}
        {mode === 'control' && status === 'running' && (
          <div className="sim-overlay-layer hide-xs">
            <div
              className="sim-ghost-cursor"
              style={{ left: `${currentStep.cursor.x}%`, top: `${currentStep.cursor.y}%` }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="#38bdf8" stroke="#061019" strokeWidth="2">
                <path d="M4 3l7.5 18 2.6-6.9L21 11.5 4 3z" />
              </svg>
              <span
                className="mono"
                style={{
                  background: 'rgba(6, 16, 25, 0.94)',
                  border: '1px solid rgba(56, 189, 248, 0.65)',
                  color: '#bae6fd',
                  fontSize: 10.5,
                  padding: '2px 7px',
                  borderRadius: 999,
                }}
              >
                OpenSkydive
              </span>
            </div>
            {currentStep.click && (
              <div
                key={rippleKey}
                className="sim-ripple"
                style={{ left: `${currentStep.cursor.x}%`, top: `${currentStep.cursor.y}%` }}
              />
            )}
          </div>
        )}

        {/* Simulated OpenSkydive Floating HUD (interactive prompt + mode switch) */}
        <div
          className="sim-hud-dock"
          onClick={(e) => e.stopPropagation()}
          onPointerMove={(e) => e.stopPropagation()}
        >
          {status === 'approval' && (
            <div
              style={{
                background: 'rgba(26, 17, 10, 0.96)',
                border: '1px solid rgba(251, 191, 36, 0.6)',
                borderRadius: 14,
                padding: '10px 14px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 12.5 }}>
                <ShieldAlert size={16} color="#fbbf24" style={{ flexShrink: 0 }} />
                <span>
                  <strong style={{ color: '#fde68a' }}>Confirm sensitive action:</strong>{' '}
                  {scenario.approvalReason}
                </span>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="btn"
                  style={{ height: 30, padding: '0 11px', fontSize: 12, background: 'rgba(251,113,133,0.16)', color: '#fda4af' }}
                  onClick={() => setStatus('paused_human')}
                >
                  <X size={13} /> Cancel
                </button>
                <button
                  type="button"
                  className="btn"
                  style={{ height: 30, padding: '0 11px', fontSize: 12, background: '#38bdf8', color: '#061019' }}
                  onClick={() => setStatus('done')}
                >
                  <Check size={13} /> Allow
                </button>
              </div>
            </div>
          )}

          {status === 'paused_human' && (
            <div
              style={{
                background: 'rgba(24, 18, 9, 0.96)',
                border: '1px solid rgba(251, 191, 36, 0.55)',
                borderRadius: 14,
                padding: '9px 14px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                fontSize: 12.5,
                flexWrap: 'wrap',
              }}
            >
              <span style={{ color: '#fde68a' }}>
                <strong>Mouse Escape triggered</strong> — human movement detected, AI yielded immediately.
              </span>
              <button
                type="button"
                className="btn"
                style={{ height: 28, padding: '0 10px', fontSize: 11.5, background: '#fbbf24', color: '#111827' }}
                onClick={() => restart()}
              >
                <Play size={12} /> Replay
              </button>
            </div>
          )}

          <div
            style={{
              fontSize: 12,
              color: '#cbd5e1',
              padding: '0 6px',
              display: 'flex',
              alignItems: 'center',
              gap: 7,
            }}
          >
            <Sparkles size={13} color={mode === 'guide' ? '#34d399' : '#38bdf8'} style={{ flexShrink: 0 }} />
            <span>{status === 'done' ? `Completed: ${scenario.prompt}` : currentStep.caption}</span>
          </div>

          <form className="sim-hud-pill" onSubmit={handleCustomPrompt}>
            <input
              className="sim-hud-input"
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              aria-label="Try typing an instruction into the simulated OpenSkydive HUD"
              placeholder='Try typing: "rm -rf logs", "send email", or "guide me"...'
            />

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexShrink: 0 }}>
              <div className="sim-mode-toggle">
                <button
                  type="button"
                  className={`sim-mode-btn ${mode === 'guide' ? 'active' : ''}`}
                  onClick={() => restart(scenario, 'guide')}
                >
                  <Eye size={11} style={{ marginRight: 4, verticalAlign: -1 }} />
                  Guide
                </button>
                <button
                  type="button"
                  className={`sim-mode-btn ${mode === 'control' ? 'active' : ''}`}
                  onClick={() => restart(scenario, 'control')}
                >
                  <MousePointerClick size={11} style={{ marginRight: 4, verticalAlign: -1 }} />
                  Control
                </button>
              </div>
              <button
                type="submit"
                aria-label="Run simulated instruction"
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 9,
                  border: 'none',
                  background: '#38bdf8',
                  color: '#061019',
                  display: 'grid',
                  placeItems: 'center',
                  cursor: 'pointer',
                }}
              >
                <ArrowUp size={14} />
              </button>
              <button
                type="button"
                aria-label="Replay scenario"
                onClick={() => restart()}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 9,
                  border: '1px solid rgba(255,255,255,0.14)',
                  background: 'rgba(255,255,255,0.07)',
                  color: '#e2e8f0',
                  display: 'grid',
                  placeItems: 'center',
                  cursor: 'pointer',
                }}
              >
                <RotateCcw size={13} />
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
