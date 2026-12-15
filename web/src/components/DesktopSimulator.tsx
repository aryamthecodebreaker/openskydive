import React, { useEffect, useRef, useState } from 'react';
import {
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
        caption: 'Clicking Export Asset — ready in ~/Exports',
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
        tag: 'Verify v0.1.0 notes',
        step: 1,
        cursor: { x: 48, y: 34 },
      },
      {
        caption: 'Paused before sending outbound email — awaiting your approval',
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
    prompt: 'Show me where to enable Per-Monitor DPI scaling without clicking',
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

export function DesktopSimulator() {
  const [scenarioId, setScenarioId] = useState<string>('export');
  const [mode, setMode] = useState<SimMode>('control');
  const [stepIdx, setStepIdx] = useState(0);
  const [status, setStatus] = useState<'running' | 'guiding' | 'paused_human' | 'approval' | 'done'>('running');
  const [rippleKey, setRippleKey] = useState(0);
  const [humanTakeoverMs, setHumanTakeoverMs] = useState<number | null>(null);
  const lastMoveRef = useRef<{ x: number; y: number } | null>(null);

  const scenario = SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0];
  const currentStep = scenario.steps[Math.min(stepIdx, scenario.steps.length - 1)];

  const restart = (nextScenarioId = scenarioId, nextMode = mode) => {
    setScenarioId(nextScenarioId);
    setMode(nextMode);
    setStepIdx(0);
    setHumanTakeoverMs(null);
    lastMoveRef.current = null;
    setStatus(nextMode === 'guide' ? 'guiding' : 'running');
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
    }, 1550);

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
    const dist = Math.hypot(cur.x - prev.x, cur.y - prev.y);
    if (dist > 14) {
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
              aria-selected={sc.id === scenarioId}
              className={`scenario-pill ${sc.id === scenarioId ? 'active' : ''}`}
              onClick={() => restart(sc.id, sc.id === 'guide-shortcuts' ? 'guide' : mode)}
            >
              {sc.label}
            </button>
          ))}
        </div>

        <div className="sim-hint">
          <Hand size={14} color="#d97706" />
          <span>
            {mode === 'control' && status === 'running'
              ? 'Move your mouse (or tap) inside the desktop below to test Mouse Escape'
              : mode === 'guide'
                ? 'Guide Mode draws click-through overlays without touching your cursor'
                : 'Try switching scenarios or toggling Guide / Control mode'}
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
              Desktop Preview <span className="hide-xs">· Windows 11 / macOS / Linux</span>
            </span>
          </div>
          <div
            className="mono"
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
              <span className="mono" style={{ fontSize: 10.5 }}>2x</span>
            </div>
            <div className="mock-layer">HUD Overlay Spec</div>
            <div className="mock-layer">Safety Callout</div>
            <div className="mock-label" style={{ marginTop: 12 }}>Quick Status</div>
            <div className="mock-layer" style={{ fontSize: 11.5, color: '#94a3b8' }}>
              <span>RAM Budget</span>
              <span className="mono" style={{ color: '#34d399' }}>84 MB</span>
            </div>
          </aside>

          <div className="mock-center">
            <div className={`mock-card ${ringClass('release-card')}`}>
              {renderTag('release-card')}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 8 }}>
                <span className="mono" style={{ fontSize: 11.5, color: '#7dd3fc' }}>
                  release-v0.1.0.md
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
                OpenSkydive Desktop v0.1.0
              </div>
              <p style={{ fontSize: 13, lineHeight: 1.55, color: '#94a3b8' }}>
                Real-time vision + voice desktop co-pilot with Per-Monitor DPI-v2 Windows bridge,
                click-through overlay canvas, Mouse Escape, and multi-provider BYOK.
              </p>
            </div>

            <div
              className={`mock-card ${ringClass('dpi-card')}`}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 14,
                flexWrap: 'wrap',
              }}
            >
              {renderTag('dpi-card')}
              <div style={{ flex: 1, minWidth: 200 }}>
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

        {/* Simulated OpenSkydive Floating HUD */}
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

          <div className="sim-hud-pill">
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0, flex: 1 }}>
              <Sparkles size={15} color={mode === 'guide' ? '#34d399' : '#38bdf8'} style={{ flexShrink: 0 }} />
              <span
                style={{
                  fontSize: 13,
                  color: '#e2e8f0',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {status === 'done' ? `Completed: ${scenario.prompt}` : currentStep.caption}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
              <div className="sim-mode-toggle">
                <button
                  type="button"
                  className={`sim-mode-btn ${mode === 'guide' ? 'active' : ''}`}
                  onClick={() => restart(scenarioId, 'guide')}
                >
                  <Eye size={11} style={{ marginRight: 4, verticalAlign: -1 }} />
                  Guide
                </button>
                <button
                  type="button"
                  className={`sim-mode-btn ${mode === 'control' ? 'active' : ''}`}
                  onClick={() => restart(scenarioId, 'control')}
                >
                  <MousePointerClick size={11} style={{ marginRight: 4, verticalAlign: -1 }} />
                  Control
                </button>
              </div>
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
          </div>
        </div>
      </div>
    </div>
  );
}
