import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, ShieldAlert, ShieldCheck } from 'lucide-react';

const SAFETY_RULES = [
  { regex: /\b(rm\s+-rf|del\s+\/[fq]|format\s+[a-z]:|remove-item.*-recurse|empty\s+trash|delete\s+permanently)\b/i, reason: 'Destructive deletion detected — pauses for approval' },
  { regex: /\b(send\s+email|send\s+message|publish\s+post|tweet|post\s+reply)\b/i, reason: 'Outbound message detected — pauses for approval' },
  { regex: /\b(pay\s+now|checkout|place\s+order|wire\s+transfer|buy\s+now)\b/i, reason: 'Financial action detected — pauses for approval' },
  { regex: /\b(sudo\s+|reg\s+delete|shutdown|shift\+delete|alt\+f4)\b/i, reason: 'Privileged system action detected — pauses for approval' },
  { regex: /\b(password|credit\s*card|api[_\s-]*key|private\s*key)\b/i, reason: 'Credential interaction detected — pauses for approval' },
];

const TEST_PRESETS = [
  'Open Layers panel',
  'rm -rf ./old-backups',
  'Click Send email button',
  'Checkout & pay now',
  'Shift+Delete selected file',
];

export function SafetyLab() {
  const [escArmed, setEscArmed] = useState(true);
  const [escPressed, setEscPressed] = useState(false);
  const [escMessage, setEscMessage] = useState('Armed — tap Esc twice quickly (keyboard or keycap)');
  const lastTapRef = useRef<number>(0);

  const [sampleAction, setSampleAction] = useState('Click Send email button');

  const handleEscTap = () => {
    setEscPressed(true);
    window.setTimeout(() => setEscPressed(false), 110);

    const now = Date.now();
    if (now - lastTapRef.current <= 450) {
      lastTapRef.current = 0;
      setEscArmed(false);
      setEscMessage('Kill switch tripped — session aborted & screen overlays wiped.');
    } else {
      lastTapRef.current = now;
      if (escArmed) {
        setEscMessage('First Esc detected — tap once more within 450ms to kill');
      }
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleEscTap();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const matchedRule = SAFETY_RULES.find((r) => r.regex.test(sampleAction));

  return (
    <div className="lab-grid">
      <div className="instrument-panel">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <h3 className="stage-title">Live Double-Tap Esc Kill Switch</h3>
          <span className={`verdict-pill ${escArmed ? 'verdict-safe' : 'verdict-review'}`}>
            {escArmed ? 'ARMED' : 'STOPPED'}
          </span>
        </div>
        <p className="stage-body">
          Single <span className="mono">Esc</span> passes through normally to your editor or game.
          Double-tapping <span className="mono">Esc</span> within{' '}
          <span className="mono tabular">450ms</span> aborts OpenSkydive globally. Try it right now:
        </p>

        <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 4, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`keycap ${escPressed ? 'pressed' : ''}`}
            onClick={handleEscTap}
          >
            Esc
          </button>
          <div style={{ flex: 1, minWidth: 180 }}>
            <div style={{ fontSize: 13.5, fontWeight: 600, color: escArmed ? 'var(--ink)' : 'var(--amber)' }}>
              {escMessage}
            </div>
            {!escArmed && (
              <button
                type="button"
                className="btn btn-secondary"
                style={{ height: 32, padding: '0 12px', fontSize: 12, marginTop: 8 }}
                onClick={() => {
                  setEscArmed(true);
                  setEscMessage('Armed — tap Esc twice quickly (keyboard or keycap)');
                }}
              >
                Re-arm simulator
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="instrument-panel">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <h3 className="stage-title">Deterministic Safety Classifier</h3>
          <span className={`verdict-pill ${matchedRule ? 'verdict-review' : 'verdict-safe'}`}>
            {matchedRule ? (
              <>
                <ShieldAlert size={13} /> REVIEW GATE
              </>
            ) : (
              <>
                <ShieldCheck size={13} /> AUTO-SAFE
              </>
            )}
          </span>
        </div>
        <p className="stage-body">
          Every click, text entry, and hotkey passes through{' '}
          <span className="mono">packages/shared/src/safety.ts</span> locally before touching the OS:
        </p>

        <input
          type="text"
          value={sampleAction}
          onChange={(e) => setSampleAction(e.target.value)}
          aria-label="Test an action against the OpenSkydive safety classifier"
          style={{
            width: '100%',
            padding: '10px 12px',
            borderRadius: 10,
            border: '1px solid var(--line-strong)',
            background: 'var(--bg)',
            fontSize: 13.5,
            fontFamily: 'JetBrains Mono, monospace',
          }}
        />

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {TEST_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setSampleAction(preset)}
              style={{
                border: '1px solid var(--line)',
                background: sampleAction === preset ? 'var(--ink)' : 'var(--bg)',
                color: sampleAction === preset ? '#ffffff' : 'var(--ink-muted)',
                borderRadius: 999,
                padding: '4px 10px',
                fontSize: 11.5,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {preset}
            </button>
          ))}
        </div>

        <div
          style={{
            padding: '10px 12px',
            borderRadius: 10,
            background: matchedRule ? 'rgba(180, 83, 9, 0.08)' : 'rgba(5, 150, 105, 0.08)',
            fontSize: 13,
            color: matchedRule ? '#92400e' : '#065f46',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          {matchedRule ? <ShieldAlert size={15} /> : <CheckCircle2 size={15} />}
          <span>{matchedRule ? matchedRule.reason : 'Safe navigation action — executes immediately in Control Mode.'}</span>
        </div>
      </div>
    </div>
  );
}
