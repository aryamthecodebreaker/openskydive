export type ProviderId = 'gemini' | 'openai' | 'anthropic' | 'ollama';

export type SessionMode = 'guide' | 'control';

export type SessionStatus =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'acting'
  | 'guiding'
  | 'awaiting_approval'
  | 'paused_human'
  | 'error';

/**
 * Normalized coordinates in 0..1000 screen space so vision models remain
 * resolution-independent across Retina/HiDPI/4K/ultrawide displays.
 */
export interface NormalizedPoint {
  x: number; // 0..1000
  y: number; // 0..1000
}

export interface NormalizedBox {
  x: number; // 0..1000 (left)
  y: number; // 0..1000 (top)
  w: number; // 0..1000 (width)
  h: number; // 0..1000 (height)
}

export type MouseButton = 'left' | 'right' | 'middle';

export type DesktopAction =
  | {
      type: 'click';
      x: number;
      y: number;
      button?: MouseButton;
      double?: boolean;
      label?: string;
    }
  | {
      type: 'move';
      x: number;
      y: number;
      label?: string;
    }
  | {
      type: 'drag';
      fromX: number;
      fromY: number;
      toX: number;
      toY: number;
      label?: string;
    }
  | {
      type: 'type';
      text: string;
      submit?: boolean;
      label?: string;
    }
  | {
      type: 'hotkey';
      keys: string[];
      label?: string;
    }
  | {
      type: 'scroll';
      x: number;
      y: number;
      deltaX?: number;
      deltaY: number;
      label?: string;
    }
  | {
      type: 'wait';
      ms: number;
      label?: string;
    }
  | {
      type: 'annotate';
      overlays: OverlayAnnotation[];
      label?: string;
    }
  | {
      type: 'done';
      summary: string;
    };

export type OverlayAnnotation =
  | {
      id: string;
      kind: 'box';
      box: NormalizedBox;
      label?: string;
      stepNumber?: number;
      color?: 'sky' | 'amber' | 'emerald' | 'rose';
    }
  | {
      id: string;
      kind: 'arrow';
      from: NormalizedPoint;
      to: NormalizedPoint;
      label?: string;
      color?: 'sky' | 'amber' | 'emerald' | 'rose';
    }
  | {
      id: string;
      kind: 'callout';
      at: NormalizedPoint;
      title: string;
      body?: string;
      color?: 'sky' | 'amber' | 'emerald' | 'rose';
    }
  | {
      id: string;
      kind: 'ripple';
      at: NormalizedPoint;
      color?: 'sky' | 'amber' | 'emerald' | 'rose';
    };

export type SafetyRiskLevel = 'safe' | 'review' | 'blocked';

export interface SafetyEvaluation {
  level: SafetyRiskLevel;
  reason?: string;
  category?: 'delete' | 'send' | 'payment' | 'system' | 'credential' | 'control_disabled';
  countdownMs?: number;
}

export interface PendingApproval {
  id: string;
  action: DesktopAction;
  evaluation: SafetyEvaluation;
  createdAt: number;
}

export interface AgentStepLog {
  id: string;
  timestamp: number;
  thought?: string;
  spoken?: string;
  action?: DesktopAction;
  status: 'pending' | 'executed' | 'approved' | 'rejected' | 'paused' | 'failed';
  error?: string;
}

export interface ProviderConfig {
  provider: ProviderId;
  geminiApiKey: string;
  geminiModel: string;
  geminiUseLive: boolean;
  openaiApiKey: string;
  openaiModel: string;
  openaiBaseUrl: string;
  anthropicApiKey: string;
  anthropicModel: string;
  ollamaBaseUrl: string;
  ollamaModel: string;
}

export interface SafetyConfig {
  mouseEscapeEnabled: boolean;
  mouseEscapeThresholdPx: number;
  doubleEscKillEnabled: boolean;
  confirmSensitiveActions: boolean;
  sensitiveCountdownMs: number;
  privacyGuardEnabled: boolean;
  excludedWindowPatterns: string[];
}

export interface AppConfig {
  providers: ProviderConfig;
  safety: SafetyConfig;
  defaultMode: SessionMode;
  toggleHudShortcut: string;
  emergencyStopShortcut: string;
  captureFps: number;
  voiceAutoSend: boolean;
  speakResponses: boolean;
}

export interface SessionSnapshot {
  status: SessionStatus;
  mode: SessionMode;
  provider: ProviderId;
  activeGoal: string;
  transcript: string;
  assistantText: string;
  steps: AgentStepLog[];
  overlays: OverlayAnnotation[];
  ghostCursor: NormalizedPoint | null;
  pendingApproval: PendingApproval | null;
  micActive: boolean;
  lastError: string | null;
  fps: number;
  latencyMs: number;
}

export const DEFAULT_APP_CONFIG: AppConfig = {
  providers: {
    provider: 'gemini',
    geminiApiKey: '',
    geminiModel: 'gemini-2.5-flash',
    geminiUseLive: true,
    openaiApiKey: '',
    openaiModel: 'gpt-4.1',
    openaiBaseUrl: 'https://api.openai.com/v1',
    anthropicApiKey: '',
    anthropicModel: 'claude-sonnet-4-20250514',
    ollamaBaseUrl: 'http://127.0.0.1:11434',
    ollamaModel: 'qwen2.5vl:3b',
  },
  safety: {
    mouseEscapeEnabled: true,
    mouseEscapeThresholdPx: 32,
    doubleEscKillEnabled: true,
    confirmSensitiveActions: true,
    sensitiveCountdownMs: 3000,
    privacyGuardEnabled: true,
    excludedWindowPatterns: [
      '1password',
      'bitwarden',
      'keepass',
      'lastpass',
      'dashlane',
      'windows security',
      'credential manager',
      'keychain access',
    ],
  },
  defaultMode: 'control',
  toggleHudShortcut: 'CommandOrControl+Shift+Space',
  emergencyStopShortcut: 'CommandOrControl+Shift+Escape',
  captureFps: 2,
  voiceAutoSend: true,
  speakResponses: true,
};
