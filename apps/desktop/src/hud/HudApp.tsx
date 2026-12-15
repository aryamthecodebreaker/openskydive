import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Eraser,
  Eye,
  GripVertical,
  Layers,
  Mic,
  MicOff,
  MousePointerClick,
  Settings,
  ShieldAlert,
  Square,
  X,
} from 'lucide-react';
import type { ProviderId, SessionSnapshot } from '@openskydive/shared';
import { useVoice } from './useVoice';

const PROVIDER_LABELS: Record<ProviderId, string> = {
  gemini: 'Gemini',
  openai: 'OpenAI',
  anthropic: 'Claude',
  ollama: 'Ollama',
};

export function HudApp() {
  const [snap, setSnap] = useState<SessionSnapshot | null>(null);
  const [prompt, setPrompt] = useState('');
  const [showSteps, setShowSteps] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let mounted = true;
    void window.skydive.getSnapshot().then((s) => {
      if (mounted) setSnap(s);
    });
    const unsubSnap = window.skydive.onSnapshot((next) => setSnap(next));
    const unsubSpeak = window.skydive.onSpeakText((text) => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utt = new SpeechSynthesisUtterance(text);
        utt.rate = 1.08;
        window.speechSynthesis.speak(utt);
      }
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        void window.skydive.notifyEscapeTap();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      mounted = false;
      unsubSnap();
      unsubSpeak();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const voice = useVoice({
    onFinalTranscript: (text) => {
      setPrompt('');
      void window.skydive.submitPrompt(text);
    },
    onInterimTranscript: (interim) => {
      void window.skydive.setMicState(true, interim);
    },
    onAudioChunk: (pcm16Base64) => {
      void window.skydive.sendAudioChunk(pcm16Base64);
    },
    onStateChange: (active) => {
      void window.skydive.setMicState(active, '');
    },
  });

  const isBusy =
    snap?.status === 'thinking' ||
    snap?.status === 'acting' ||
    snap?.status === 'awaiting_approval';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed) return;
    setPrompt('');
    void window.skydive.submitPrompt(trimmed);
  };

  const statusDotColor =
    snap?.status === 'acting'
      ? '#38bdf8'
      : snap?.status === 'guiding'
        ? '#34d399'
        : snap?.status === 'paused_human' || snap?.status === 'awaiting_approval'
          ? '#fbbf24'
          : snap?.status === 'error'
            ? '#fb7185'
            : '#64748b';

  return (
    <div className="hud-shell">
      {showSteps && snap && snap.steps.length > 0 && (
        <div
          className="no-drag"
          style={{
            width: '100%',
            maxWidth: 640,
            maxHeight: 118,
            overflowY: 'auto',
            background: 'rgba(11, 15, 23, 0.94)',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: 14,
            padding: '8px 12px',
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            backdropFilter: 'blur(20px)',
          }}
        >
          {snap.steps.slice(-5).map((step, i) => (
            <div
              key={step.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                fontSize: 11.5,
                color: '#cbd5e1',
              }}
            >
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                <strong style={{ color: '#7dd3fc', marginRight: 6 }}>{i + 1}.</strong>
                {step.thought || step.action?.type || 'Step'}
              </span>
              <span
                style={{
                  fontFamily: 'JetBrains Mono, monospace',
                  fontSize: 10.5,
                  color:
                    step.status === 'executed'
                      ? '#34d399'
                      : step.status === 'rejected' || step.status === 'failed'
                        ? '#fb7185'
                        : '#fbbf24',
                  flexShrink: 0,
                }}
              >
                {step.status}
              </span>
            </div>
          ))}
        </div>
      )}

      {snap?.pendingApproval && (
        <div className="approval-card no-drag">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <ShieldAlert size={18} color="#fbbf24" style={{ flexShrink: 0 }} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: '#fde68a' }}>
                Confirm sensitive action
              </div>
              <div
                style={{
                  fontSize: 12,
                  color: '#e2e8f0',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {snap.pendingApproval.evaluation.reason} —{' '}
                {'label' in snap.pendingApproval.action && snap.pendingApproval.action.label
                  ? snap.pendingApproval.action.label
                  : snap.pendingApproval.action.type}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
            <button
              className="icon-btn danger"
              onClick={() => void window.skydive.resolveApproval(snap.pendingApproval!.id, false)}
            >
              <X size={14} /> Cancel
            </button>
            <button
              className="icon-btn primary"
              onClick={() => void window.skydive.resolveApproval(snap.pendingApproval!.id, true)}
            >
              <Check size={14} /> Allow
            </button>
          </div>
        </div>
      )}

      {(snap?.assistantText || snap?.transcript || voice.error) && (
        <div className="status-banner no-drag">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: 999,
                background: statusDotColor,
                boxShadow: `0 0 10px ${statusDotColor}`,
                flexShrink: 0,
              }}
            />
            <span
              style={{
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {voice.error || snap?.transcript || snap?.assistantText}
            </span>
          </div>
          <div className="hud-meta" style={{ flexShrink: 0 }}>
            {snap?.latencyMs ? <span>{snap.latencyMs}ms</span> : null}
            {snap && snap.steps.length > 0 && (
              <button
                className="icon-btn"
                style={{ height: 24, minWidth: 24, padding: '0 7px', fontSize: 11 }}
                onClick={() => setShowSteps((v) => !v)}
              >
                {showSteps ? <ChevronDown size={12} /> : <ChevronUp size={12} />}
                {snap.steps.length}
              </button>
            )}
            {snap && snap.overlays.length > 0 && (
              <button
                className="icon-btn"
                style={{ height: 24, minWidth: 24, padding: '0 6px', fontSize: 11 }}
                title="Clear screen annotations"
                onClick={() => void window.skydive.clearOverlays()}
              >
                <Eraser size={12} /> Clear
              </button>
            )}
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className={`hud-pill ${isBusy || voice.active ? 'active' : ''}`}
      >
        <div
          className="drag-handle"
          title="Drag OpenSkydive bar"
          style={{
            display: 'flex',
            alignItems: 'center',
            color: '#64748b',
            padding: '4px 2px',
            cursor: 'grab',
          }}
        >
          <GripVertical size={15} />
        </div>

        <button
          type="button"
          className={`icon-btn no-drag ${voice.active ? 'mic-live' : ''}`}
          onClick={voice.toggle}
          title={voice.active ? 'Stop voice listening' : 'Speak to OpenSkydive'}
          style={{ position: 'relative' }}
        >
          {voice.active ? <Mic size={16} /> : <MicOff size={16} />}
          {voice.active && (
            <span
              style={{
                position: 'absolute',
                bottom: 3,
                left: 8,
                right: 8,
                height: 2,
                borderRadius: 2,
                background: '#38bdf8',
                transform: `scaleX(${Math.max(0.2, voice.level)})`,
                transition: 'transform 60ms linear',
              }}
            />
          )}
        </button>

        <input
          ref={inputRef}
          className="hud-input no-drag"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={
            snap?.mode === 'guide'
              ? 'Ask how to do anything on screen… (Guide Mode)'
              : 'Tell OpenSkydive what to do, or speak anytime…'
          }
        />

        <div className="mode-switch no-drag" title="Switch between Guide Mode and Control Mode">
          <button
            type="button"
            className={`mode-btn ${snap?.mode === 'guide' ? 'selected' : ''}`}
            onClick={() => void window.skydive.setMode('guide')}
          >
            <Eye size={11} style={{ marginRight: 4, verticalAlign: -1 }} />
            Guide
          </button>
          <button
            type="button"
            className={`mode-btn ${snap?.mode === 'control' ? 'selected' : ''}`}
            onClick={() => void window.skydive.setMode('control')}
          >
            <MousePointerClick size={11} style={{ marginRight: 4, verticalAlign: -1 }} />
            Control
          </button>
        </div>

        {isBusy ? (
          <button
            type="button"
            className="icon-btn danger no-drag"
            onClick={() => void window.skydive.stopSession('Stopped by user.')}
            title="Stop immediately (or double-tap Esc / move mouse)"
          >
            <Square size={13} fill="currentColor" /> Stop
          </button>
        ) : (
          <button type="submit" className="icon-btn primary no-drag" title="Run instruction">
            <ArrowUp size={16} />
          </button>
        )}

        <button
          type="button"
          className="icon-btn no-drag"
          onClick={() => void window.skydive.runOverlayDemo()}
          title="Test click-through screen overlays (no API key needed)"
        >
          <Layers size={15} />
        </button>

        <button
          type="button"
          className="icon-btn no-drag"
          onClick={() => void window.skydive.openSettings()}
          title="Provider & Safety Settings"
        >
          <Settings size={15} />
        </button>
      </form>

      <div className="hud-meta no-drag">
        <span>{snap ? PROVIDER_LABELS[snap.provider] : 'OpenSkydive'}</span>
        <span>·</span>
        <span>Move mouse to take over</span>
        <span>·</span>
        <span>
          <span className="kbd">Esc</span> <span className="kbd">Esc</span> to kill
        </span>
      </div>
    </div>
  );
}
