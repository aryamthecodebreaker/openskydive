import React, { useEffect, useState } from 'react';
import type { OverlayAnnotation, SessionSnapshot } from '@openskydive/shared';

const COLOR_MAP: Record<string, { stroke: string; fill: string; badge: string }> = {
  sky: { stroke: '#38bdf8', fill: 'rgba(56, 189, 248, 0.14)', badge: '#0284c7' },
  emerald: { stroke: '#34d399', fill: 'rgba(52, 211, 153, 0.14)', badge: '#059669' },
  amber: { stroke: '#fbbf24', fill: 'rgba(251, 191, 36, 0.15)', badge: '#d97706' },
  rose: { stroke: '#fb7185', fill: 'rgba(251, 113, 133, 0.15)', badge: '#e11d48' },
};

function pct(v: number): string {
  return `${Math.max(0, Math.min(100, v / 10))}%`;
}

export function OverlayApp() {
  const [snap, setSnap] = useState<SessionSnapshot | null>(null);

  useEffect(() => {
    void window.skydive.getSnapshot().then(setSnap);
    return window.skydive.onSnapshot(setSnap);
  }, []);

  const auraClass =
    snap?.status === 'acting' || snap?.status === 'thinking'
      ? snap.mode === 'guide'
        ? 'guide'
        : 'control'
      : snap?.status === 'guiding'
        ? 'guide'
        : snap?.status === 'paused_human' || snap?.status === 'awaiting_approval'
          ? 'paused'
          : '';

  const arrows = (snap?.overlays ?? []).filter(
    (o): o is Extract<OverlayAnnotation, { kind: 'arrow' }> => o.kind === 'arrow'
  );

  return (
    <div className="overlay-root">
      <div className={`overlay-frame-aura ${auraClass}`} />

      {/* SVG layer for smooth curved arrows */}
      <svg
        viewBox="0 0 1000 1000"
        preserveAspectRatio="none"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      >
        <defs>
          {Object.entries(COLOR_MAP).map(([name, c]) => (
            <marker
              key={name}
              id={`arrow-${name}`}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill={c.stroke} />
            </marker>
          ))}
        </defs>
        {arrows.map((arrow) => {
          const palette = COLOR_MAP[arrow.color ?? 'sky'] ?? COLOR_MAP.sky;
          const midX = (arrow.from.x + arrow.to.x) / 2;
          const midY = Math.min(arrow.from.y, arrow.to.y) - 45;
          return (
            <g key={arrow.id}>
              <path
                d={`M ${arrow.from.x} ${arrow.from.y} Q ${midX} ${midY} ${arrow.to.x} ${arrow.to.y}`}
                fill="none"
                stroke={palette.stroke}
                strokeWidth="3.2"
                strokeLinecap="round"
                markerEnd={`url(#arrow-${arrow.color ?? 'sky'})`}
              />
            </g>
          );
        })}
      </svg>

      {/* Boxes, callouts, and click ripples */}
      {(snap?.overlays ?? []).map((ov) => {
        const palette = COLOR_MAP[ov.color ?? 'sky'] ?? COLOR_MAP.sky;

        if (ov.kind === 'box') {
          return (
            <div
              key={ov.id}
              style={{
                position: 'absolute',
                left: pct(ov.box.x),
                top: pct(ov.box.y),
                width: pct(ov.box.w),
                height: pct(ov.box.h),
                border: `2px solid ${palette.stroke}`,
                background: palette.fill,
                borderRadius: 10,
                boxShadow: `0 0 24px ${palette.fill}`,
              }}
            >
              {(ov.label || ov.stepNumber) && (
                <div
                  style={{
                    position: 'absolute',
                    top: -28,
                    left: 0,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    background: 'rgba(10, 14, 22, 0.94)',
                    border: `1px solid ${palette.stroke}`,
                    color: '#f8fafc',
                    padding: '3px 9px',
                    borderRadius: 999,
                    fontSize: 12,
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                    boxShadow: '0 8px 20px rgba(0,0,0,0.4)',
                  }}
                >
                  {ov.stepNumber ? (
                    <span
                      style={{
                        width: 18,
                        height: 18,
                        borderRadius: 999,
                        background: palette.badge,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 11,
                      }}
                    >
                      {ov.stepNumber}
                    </span>
                  ) : null}
                  {ov.label}
                </div>
              )}
            </div>
          );
        }

        if (ov.kind === 'callout') {
          return (
            <div
              key={ov.id}
              style={{
                position: 'absolute',
                left: pct(ov.at.x),
                top: pct(ov.at.y),
                transform: 'translate(-12%, -115%)',
                maxWidth: 260,
                background: 'rgba(10, 14, 22, 0.94)',
                border: `1px solid ${palette.stroke}`,
                borderRadius: 12,
                padding: '8px 12px',
                boxShadow: '0 14px 32px rgba(0,0,0,0.48)',
              }}
            >
              <div style={{ fontSize: 12.5, fontWeight: 600, color: '#f8fafc' }}>{ov.title}</div>
              {ov.body && (
                <div style={{ fontSize: 11.5, color: '#cbd5e1', marginTop: 2 }}>{ov.body}</div>
              )}
            </div>
          );
        }

        if (ov.kind === 'ripple') {
          return (
            <div
              key={ov.id}
              className="overlay-ripple"
              style={{
                left: pct(ov.at.x),
                top: pct(ov.at.y),
                borderColor: palette.stroke,
              }}
            />
          );
        }

        return null;
      })}

      {/* Live AI ghost cursor indicator */}
      {snap?.ghostCursor && (
        <div
          style={{
            position: 'absolute',
            left: pct(snap.ghostCursor.x),
            top: pct(snap.ghostCursor.y),
            transform: 'translate(-4px, -4px)',
            transition: 'left 140ms cubic-bezier(0.22, 1, 0.36, 1), top 140ms cubic-bezier(0.22, 1, 0.36, 1)',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="#38bdf8" stroke="#061019" strokeWidth="2">
            <path d="M4 3l7.5 18 2.6-6.9L21 11.5 4 3z" />
          </svg>
          <span
            style={{
              background: 'rgba(6, 16, 25, 0.92)',
              border: '1px solid rgba(56, 189, 248, 0.6)',
              color: '#bae6fd',
              fontSize: 11,
              fontWeight: 600,
              padding: '2px 7px',
              borderRadius: 999,
            }}
          >
            OpenSkydive
          </span>
        </div>
      )}
    </div>
  );
}
