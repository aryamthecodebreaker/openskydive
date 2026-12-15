import { didHumanMoveMouse, type SafetyConfig } from '@openskydive/shared';
import type { InputController } from './input-controller.js';

export interface SafetyGuardCallbacks {
  onHumanTakeover: () => void;
  onDoubleEscape: () => void;
}

export class SafetyGuard {
  private timer: NodeJS.Timeout | null = null;
  private isPolling = false;
  private wasEscapeDown = false;
  private lastEscapeTapAt = 0;

  constructor(
    private readonly input: InputController,
    private getSafetyConfig: () => SafetyConfig,
    private isAgentControlActive: () => boolean,
    private readonly callbacks: SafetyGuardCallbacks
  ) {}

  public start(): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      void this.tick();
    }, 55);
  }

  public stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  public notifyEscapeTap(): void {
    const cfg = this.getSafetyConfig();
    if (!cfg.doubleEscKillEnabled) return;
    const now = Date.now();
    if (now - this.lastEscapeTapAt <= 450) {
      this.lastEscapeTapAt = 0;
      this.callbacks.onDoubleEscape();
    } else {
      this.lastEscapeTapAt = now;
    }
  }

  private async tick(): Promise<void> {
    if (this.isPolling) return;
    const cfg = this.getSafetyConfig();
    const controlActive = this.isAgentControlActive();
    // Stay at ~0% CPU on ultrabooks when no agent session is actively running
    if (!controlActive) return;

    this.isPolling = true;
    try {
      const { cursor, escapeDown } = await this.input.pollCursorAndEscape();

      // Detect rising edge of Escape key for Double-Tap Esc kill switch
      if (escapeDown && !this.wasEscapeDown) {
        this.notifyEscapeTap();
      }
      this.wasEscapeDown = escapeDown;

      // Mouse Escape: if the user physically moves the mouse while AI is controlling, yield immediately
      if (controlActive && cfg.mouseEscapeEnabled) {
        const expected = this.input.getLastAiTarget();
        if (didHumanMoveMouse(expected, cursor, cfg.mouseEscapeThresholdPx)) {
          this.input.clearAiTarget();
          this.callbacks.onHumanTakeover();
        }
      }
    } catch {
      // ignore transient poll failures
    } finally {
      this.isPolling = false;
    }
  }
}
