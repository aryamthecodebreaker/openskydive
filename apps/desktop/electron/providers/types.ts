import type {
  AgentStepLog,
  DesktopAction,
  OverlayAnnotation,
  ProviderConfig,
  SessionMode,
} from '@openskydive/shared';
import type { CapturedFrame } from '../screen-capture.js';

export interface VisionStepInput {
  goal: string;
  mode: SessionMode;
  frame: CapturedFrame;
  history: AgentStepLog[];
  config: ProviderConfig;
  signal: AbortSignal;
}

export interface VisionStepResult {
  thought: string;
  spoken?: string;
  overlays: OverlayAnnotation[];
  action: DesktopAction;
  latencyMs: number;
}

export function buildHistorySummary(history: AgentStepLog[]): string {
  if (history.length === 0) return 'No actions taken yet.';
  return history
    .slice(-8)
    .map((step, i) => {
      const act = step.action ? `${step.action.type}(${JSON.stringify(step.action)})` : 'none';
      return `${i + 1}. [${step.status}] ${step.thought ?? ''} -> ${act}`;
    })
    .join('\n');
}

export function parseModelJson(raw: string): Omit<VisionStepResult, 'latencyMs'> {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      parsed = JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
    } else {
      throw new Error(`Model did not return valid JSON: ${cleaned.slice(0, 160)}`);
    }
  }

  const overlays = Array.isArray(parsed.overlays)
    ? (parsed.overlays as OverlayAnnotation[])
    : [];

  const action = (parsed.action as DesktopAction | undefined) ?? {
    type: 'done',
    summary: typeof parsed.spoken === 'string' ? parsed.spoken : 'Step complete',
  };

  return {
    thought: typeof parsed.thought === 'string' ? parsed.thought : '',
    spoken: typeof parsed.spoken === 'string' ? parsed.spoken : undefined,
    overlays,
    action,
  };
}
