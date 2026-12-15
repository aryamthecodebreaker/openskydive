import type {
  DesktopAction,
  SafetyConfig,
  SafetyEvaluation,
  SessionMode,
} from './types.js';

const DESTRUCTIVE_PATTERNS: Array<{
  regex: RegExp;
  category: NonNullable<SafetyEvaluation['category']>;
  reason: string;
}> = [
  {
    regex: /\b(rm\s+-rf|del\s+\/[fq]|format\s+[a-z]:|rmdir\s+\/s|remove-item.*-recurse|wipe|shred|drop\s+table|truncate\s+table)\b/i,
    category: 'delete',
    reason: 'Destructive deletion command detected',
  },
  {
    regex: /\b(delete\s+permanently|empty\s+trash|delete\s+account|delete\s+repository|destroy)\b/i,
    category: 'delete',
    reason: 'Permanent deletion action detected',
  },
  {
    regex: /\b(send\s+email|send\s+message|publish\s+post|submit\s+message|post\s+reply|tweet)\b/i,
    category: 'send',
    reason: 'Outbound message or publication detected',
  },
  {
    regex: /\b(pay\s+now|place\s+order|confirm\s+purchase|transfer\s+funds|wire\s+transfer|checkout|buy\s+now)\b/i,
    category: 'payment',
    reason: 'Financial transaction or checkout detected',
  },
  {
    regex: /\b(sudo\s+|chmod\s+777|reg\s+delete|shutdown|reboot|net\s+user|powershell.*-enc)\b/i,
    category: 'system',
    reason: 'Privileged system modification detected',
  },
  {
    regex: /\b(password|passphrase|credit\s*card|cvv|ssn|seed\s*phrase|private\s*key|api[_\s-]*key)\b/i,
    category: 'credential',
    reason: 'Sensitive credential interaction detected',
  },
];

const RISKY_HOTKEYS = new Set([
  'alt+f4',
  'ctrl+alt+delete',
  'ctrl+shift+delete',
  'cmd+shift+delete',
  'cmd+backspace',
  'shift+delete',
]);

export function clampNormalized(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1000, Math.round(v)));
}

export function normalizeHotkey(keys: string[]): string {
  return keys
    .map((k) => k.trim().toLowerCase())
    .filter(Boolean)
    .join('+');
}

export function evaluateActionSafety(
  action: DesktopAction,
  mode: SessionMode,
  safety: SafetyConfig
): SafetyEvaluation {
  // In Guide Mode, never execute physical OS input actions — only annotations, wait, done
  if (
    mode === 'guide' &&
    action.type !== 'annotate' &&
    action.type !== 'wait' &&
    action.type !== 'done'
  ) {
    return {
      level: 'blocked',
      category: 'control_disabled',
      reason: 'Guide Mode is active (annotations only — OS input disabled)',
    };
  }

  if (!safety.confirmSensitiveActions) {
    return { level: 'safe' };
  }

  if (action.type === 'annotate' || action.type === 'wait' || action.type === 'done' || action.type === 'move') {
    return { level: 'safe' };
  }

  if (action.type === 'hotkey') {
    const combo = normalizeHotkey(action.keys);
    if (RISKY_HOTKEYS.has(combo)) {
      return {
        level: 'review',
        category: 'delete',
        reason: `Sensitive keyboard shortcut (${combo})`,
        countdownMs: safety.sensitiveCountdownMs,
      };
    }
  }

  const textToInspect = [
    'text' in action ? action.text : '',
    'label' in action ? action.label ?? '' : '',
  ]
    .join(' ')
    .trim();

  if (textToInspect) {
    for (const rule of DESTRUCTIVE_PATTERNS) {
      if (rule.regex.test(textToInspect)) {
        return {
          level: 'review',
          category: rule.category,
          reason: rule.reason,
          countdownMs: safety.sensitiveCountdownMs,
        };
      }
    }
  }

  return { level: 'safe' };
}

export function didHumanMoveMouse(
  expectedPx: { x: number; y: number } | null,
  actualPx: { x: number; y: number },
  thresholdPx: number
): boolean {
  if (!expectedPx) return false;
  const dx = actualPx.x - expectedPx.x;
  const dy = actualPx.y - expectedPx.y;
  return Math.hypot(dx, dy) > thresholdPx;
}

export function isSensitiveWindowTitle(
  windowTitle: string,
  safety: SafetyConfig
): { blocked: boolean; matchedPattern?: string } {
  if (!safety.privacyGuardEnabled || !windowTitle.trim()) {
    return { blocked: false };
  }
  const lower = windowTitle.toLowerCase();
  for (const rawPattern of safety.excludedWindowPatterns) {
    const pattern = rawPattern.trim().toLowerCase();
    if (pattern && lower.includes(pattern)) {
      return { blocked: true, matchedPattern: rawPattern.trim() };
    }
  }
  return { blocked: false };
}
