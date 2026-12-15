import crypto from 'node:crypto';
import path from 'node:path';
import {
  app,
  BrowserWindow,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  screen,
  shell,
  Tray,
} from 'electron';
import {
  evaluateActionSafety,
  isSensitiveWindowTitle,
  type AgentStepLog,
  type AppConfig,
  type DesktopAction,
  type OverlayAnnotation,
  type PendingApproval,
  type ProviderConfig,
  type ProviderId,
  type SessionMode,
  type SessionSnapshot,
} from '@openskydive/shared';
import { appendAuditLog } from './audit-log.js';
import { loadConfig, saveConfig } from './config-store.js';
import { InputController } from './input-controller.js';
import { testProviderConnection } from './providers/health.js';
import { GeminiLiveClient, runVisionStep } from './providers/index.js';
import { SafetyGuard } from './safety-guard.js';
import { ScreenCaptureEngine } from './screen-capture.js';

const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);

let hudWin: BrowserWindow | null = null;
let overlayWin: BrowserWindow | null = null;
let settingsWin: BrowserWindow | null = null;
let tray: Tray | null = null;

let config: AppConfig = loadConfig();
const inputController = new InputController();
const captureEngine = new ScreenCaptureEngine();

let abortController: AbortController | null = null;
let liveClient: GeminiLiveClient | null = null;
let liveFrameTimer: NodeJS.Timeout | null = null;
let pendingApprovalResolver: ((approved: boolean) => void) | null = null;

const state: SessionSnapshot = {
  status: 'idle',
  mode: config.defaultMode,
  provider: config.providers.provider,
  activeGoal: '',
  transcript: '',
  assistantText: '',
  steps: [],
  overlays: [],
  ghostCursor: null,
  pendingApproval: null,
  micActive: false,
  lastError: null,
  fps: 0,
  latencyMs: 0,
};

const safetyGuard = new SafetyGuard(
  inputController,
  () => config.safety,
  () => state.status === 'acting' || state.status === 'thinking',
  {
    onHumanTakeover: () => {
      appendAuditLog({
        mode: state.mode,
        provider: state.provider,
        event: 'human_takeover',
        goal: state.activeGoal,
        reason: 'Physical mouse moved past Mouse Escape threshold',
      });
      stopActiveRun('paused_human', 'Mouse moved — handed control back to you.');
    },
    onDoubleEscape: () => {
      appendAuditLog({
        mode: state.mode,
        provider: state.provider,
        event: 'double_esc',
        goal: state.activeGoal,
        reason: 'Global double-tap Escape kill switch triggered',
      });
      stopActiveRun('idle', 'Stopped via double-tap Escape.');
      state.overlays = [];
      broadcastSnapshot();
    },
  }
);

function rendererUrl(hash: string): string {
  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    return `${process.env.VITE_DEV_SERVER_URL}#${hash}`;
  }
  const indexHtml = path.join(__dirname, '..', 'dist', 'index.html');
  return `file://${indexHtml}#${hash}`;
}

function broadcastSnapshot(): void {
  const payload = { ...state };
  for (const win of [hudWin, overlayWin, settingsWin]) {
    if (win && !win.isDestroyed()) {
      win.webContents.send('skydive:snapshot', payload);
    }
  }
  refreshTrayMenu();
}

function speakIfEnabled(text?: string): void {
  if (!text || !config.speakResponses) return;
  if (hudWin && !hudWin.isDestroyed()) {
    hudWin.webContents.send('skydive:speak', text);
  }
}

function syncOverlayToActiveDisplay(): void {
  if (!overlayWin || overlayWin.isDestroyed()) return;
  const active = captureEngine.getActiveDisplay();
  overlayWin.setBounds({
    x: active.bounds.x,
    y: active.bounds.y,
    width: active.bounds.width,
    height: active.bounds.height,
  });
}

function createTrayIcon(): Electron.NativeImage {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24">
    <rect width="24" height="24" rx="6" fill="#0b0f17"/>
    <path d="M3.5 10.5C3.5 6.4 7.3 3.4 12 3.4s8.5 3 8.5 7.1c-2.5-1.3-5.4-1.9-8.5-1.9s-6 .6-8.5 1.9Z" fill="#38bdf8"/>
    <path d="M6.8 10.5L12 20L17.2 10.5" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
  const dataUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
  return nativeImage.createFromDataURL(dataUrl).resize({ width: 18, height: 18 });
}

function refreshTrayMenu(): void {
  if (!tray) return;
  const menu = Menu.buildFromTemplate([
    {
      label: hudWin?.isVisible() ? 'Hide Floating HUD' : 'Show Floating HUD',
      click: () => toggleHudVisibility(),
    },
    { type: 'separator' },
    {
      label: 'Guide Mode (Annotations Only)',
      type: 'radio',
      checked: state.mode === 'guide',
      click: () => {
        state.mode = 'guide';
        broadcastSnapshot();
      },
    },
    {
      label: 'Control Mode (Live Mouse & Keyboard)',
      type: 'radio',
      checked: state.mode === 'control',
      click: () => {
        state.mode = 'control';
        broadcastSnapshot();
      },
    },
    { type: 'separator' },
    {
      label: 'Try Overlay Demo (No API Key)',
      click: () => void runOverlayDemoSequence(),
    },
    {
      label: 'Emergency Stop & Clear Overlays',
      click: () => {
        stopActiveRun('idle', 'Stopped from tray.');
        state.overlays = [];
        broadcastSnapshot();
      },
    },
    { type: 'separator' },
    { label: 'Settings (Providers & Safety)…', click: () => openSettingsWindow() },
    {
      label: 'Report Issue on GitHub…',
      click: () => void shell.openExternal('https://github.com/aryamthecodebreaker/openskydive/issues/new'),
    },
    { type: 'separator' },
    { label: 'Quit OpenSkydive', click: () => app.quit() },
  ]);
  tray.setContextMenu(menu);
}

function createTray(): void {
  tray = new Tray(createTrayIcon());
  tray.setToolTip('OpenSkydive — Real-time AI desktop interface');
  tray.on('click', () => toggleHudVisibility());
  refreshTrayMenu();
}

function toggleHudVisibility(): void {
  if (!hudWin || hudWin.isDestroyed()) return;
  if (hudWin.isVisible()) {
    hudWin.hide();
  } else {
    hudWin.show();
    hudWin.focus();
  }
  refreshTrayMenu();
}

function createOverlayWindow(): void {
  const primary = screen.getPrimaryDisplay();
  overlayWin = new BrowserWindow({
    x: primary.bounds.x,
    y: primary.bounds.y,
    width: primary.bounds.width,
    height: primary.bounds.height,
    transparent: true,
    backgroundColor: '#00000000',
    frame: false,
    resizable: false,
    movable: false,
    focusable: false,
    hasShadow: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  overlayWin.setAlwaysOnTop(true, 'screen-saver');
  overlayWin.setIgnoreMouseEvents(true, { forward: true });
  overlayWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  void overlayWin.loadURL(rendererUrl('overlay'));
}

function createHudWindow(): void {
  const primary = screen.getPrimaryDisplay();
  const hudWidth = 680;
  const hudHeight = 320;
  const x = Math.round(primary.workArea.x + (primary.workArea.width - hudWidth) / 2);
  const y = Math.round(primary.workArea.y + primary.workArea.height - hudHeight - 16);

  hudWin = new BrowserWindow({
    x,
    y,
    width: hudWidth,
    height: hudHeight,
    transparent: true,
    backgroundColor: '#00000000',
    frame: false,
    resizable: false,
    hasShadow: false,
    skipTaskbar: false,
    alwaysOnTop: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  hudWin.setAlwaysOnTop(true, 'floating');
  hudWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  void hudWin.loadURL(rendererUrl('hud'));
}

function openSettingsWindow(): void {
  if (settingsWin && !settingsWin.isDestroyed()) {
    settingsWin.focus();
    return;
  }

  settingsWin = new BrowserWindow({
    width: 640,
    height: 700,
    title: 'OpenSkydive Settings',
    backgroundColor: '#0b0e14',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  settingsWin.on('closed', () => {
    settingsWin = null;
  });

  void settingsWin.loadURL(rendererUrl('settings'));
}

function stopLiveBridge(): void {
  if (liveFrameTimer) {
    clearInterval(liveFrameTimer);
    liveFrameTimer = null;
  }
  liveClient?.close();
  liveClient = null;
}

function stopActiveRun(nextStatus: SessionSnapshot['status'], notice?: string): void {
  abortController?.abort();
  abortController = null;
  inputController.clearAiTarget();
  stopLiveBridge();

  if (pendingApprovalResolver) {
    pendingApprovalResolver(false);
    pendingApprovalResolver = null;
  }

  state.pendingApproval = null;
  state.ghostCursor = null;
  state.status = nextStatus;
  if (notice) {
    state.assistantText = notice;
  }
  broadcastSnapshot();
}

async function runOverlayDemoSequence(): Promise<void> {
  stopActiveRun('guiding');
  syncOverlayToActiveDisplay();
  state.lastError = null;
  state.activeGoal = 'Click-through overlay demo (zero API key required)';
  state.assistantText = 'Overlay Demo active — double-tap Esc or click Clear to dismiss.';
  state.overlays = [
    {
      id: 'demo-box-1',
      kind: 'box',
      box: { x: 80, y: 120, w: 260, h: 120 },
      label: 'Click-through Guide Box',
      stepNumber: 1,
      color: 'emerald',
    },
    {
      id: 'demo-arrow-1',
      kind: 'arrow',
      from: { x: 350, y: 180 },
      to: { x: 560, y: 260 },
      color: 'sky',
    },
    {
      id: 'demo-callout-1',
      kind: 'callout',
      at: { x: 575, y: 265 },
      title: 'Zero focus stolen',
      body: 'Every click passes straight through to your desktop apps underneath.',
      color: 'sky',
    },
    {
      id: 'demo-ripple-1',
      kind: 'ripple',
      at: { x: 565, y: 260 },
      color: 'sky',
    },
  ];
  state.ghostCursor = { x: 565, y: 260 };
  state.steps = [
    {
      id: crypto.randomUUID(),
      timestamp: Date.now(),
      thought: 'Projected click-through boxes, curved arrow, callout, and ripple on active display.',
      status: 'executed',
    },
  ];
  broadcastSnapshot();
}

async function waitForUserApproval(
  action: DesktopAction,
  evaluation: PendingApproval['evaluation']
): Promise<boolean> {
  const approval: PendingApproval = {
    id: crypto.randomUUID(),
    action,
    evaluation,
    createdAt: Date.now(),
  };
  state.pendingApproval = approval;
  state.status = 'awaiting_approval';
  broadcastSnapshot();

  return new Promise<boolean>((resolve) => {
    pendingApprovalResolver = (approved: boolean) => {
      pendingApprovalResolver = null;
      state.pendingApproval = null;
      resolve(approved);
    };
  });
}

async function runGoalLoop(goal: string): Promise<void> {
  stopActiveRun('thinking');
  syncOverlayToActiveDisplay();
  state.activeGoal = goal;
  state.lastError = null;
  state.steps = [];
  state.overlays = [];
  state.assistantText = state.mode === 'guide' ? 'Analyzing screen to place visual guides…' : 'Reading screen…';
  broadcastSnapshot();

  const controller = new AbortController();
  abortController = controller;
  const maxSteps = state.mode === 'guide' ? 3 : 20;

  try {
    for (let i = 0; i < maxSteps; i++) {
      if (controller.signal.aborted) break;

      state.status = 'thinking';
      broadcastSnapshot();

      // Active Window Privacy Guard: never capture or send frames while a password manager or security dialog is focused
      const activeTitle = await inputController.getActiveWindowTitle();
      const privacyCheck = isSensitiveWindowTitle(activeTitle, config.safety);
      if (privacyCheck.blocked) {
        appendAuditLog({
          mode: state.mode,
          provider: state.provider,
          event: 'privacy_pause',
          goal,
          reason: `Focused sensitive window matched "${privacyCheck.matchedPattern}"`,
        });
        stopActiveRun(
          'paused_human',
          `Privacy Guard paused — sensitive window focused (${privacyCheck.matchedPattern}).`
        );
        return;
      }

      const frame = await captureEngine.capturePrimary();
      if (controller.signal.aborted) break;

      const result = await runVisionStep({
        goal,
        mode: state.mode,
        frame,
        history: state.steps,
        config: config.providers,
        signal: controller.signal,
      });
      if (controller.signal.aborted) break;

      state.latencyMs = result.latencyMs;
      state.fps = Number((1000 / Math.max(150, result.latencyMs)).toFixed(1));
      if (result.spoken) {
        state.assistantText = result.spoken;
        speakIfEnabled(result.spoken);
      } else if (result.thought) {
        state.assistantText = result.thought;
      }

      if (result.overlays.length > 0) {
        state.overlays = result.overlays;
      }

      const stepLog: AgentStepLog = {
        id: crypto.randomUUID(),
        timestamp: Date.now(),
        thought: result.thought,
        spoken: result.spoken,
        action: result.action,
        status: 'pending',
      };
      state.steps = [...state.steps, stepLog];
      broadcastSnapshot();

      if (result.action.type === 'done') {
        stepLog.status = 'executed';
        state.assistantText = result.action.summary || result.spoken || 'Done.';
        state.ghostCursor = null;
        state.status = state.mode === 'guide' ? 'guiding' : 'idle';
        broadcastSnapshot();
        return;
      }

      if (result.action.type === 'annotate') {
        state.overlays = result.action.overlays ?? result.overlays;
        stepLog.status = 'executed';
        state.status = 'guiding';
        broadcastSnapshot();
        if (state.mode === 'guide') return;
        continue;
      }

      const evaluation = evaluateActionSafety(result.action, state.mode, config.safety);
      if (evaluation.level === 'blocked') {
        stepLog.status = 'rejected';
        stepLog.error = evaluation.reason;
        appendAuditLog({
          mode: state.mode,
          provider: state.provider,
          event: 'action_blocked',
          goal,
          actionType: result.action.type,
          label: 'label' in result.action ? result.action.label : undefined,
          reason: evaluation.reason,
          safetyLevel: evaluation.level,
        });
        state.assistantText = evaluation.reason ?? 'Blocked by Guide Mode.';
        state.status = 'guiding';
        broadcastSnapshot();
        return;
      }

      if (evaluation.level === 'review') {
        const approved = await waitForUserApproval(result.action, evaluation);
        if (!approved || controller.signal.aborted) {
          stepLog.status = 'rejected';
          appendAuditLog({
            mode: state.mode,
            provider: state.provider,
            event: 'action_rejected',
            goal,
            actionType: result.action.type,
            label: 'label' in result.action ? result.action.label : undefined,
            reason: evaluation.reason,
            safetyLevel: evaluation.level,
          });
          state.status = 'idle';
          state.assistantText = 'Sensitive action cancelled.';
          broadcastSnapshot();
          return;
        }
        stepLog.status = 'approved';
      }

      if ('x' in result.action && 'y' in result.action) {
        state.ghostCursor = { x: result.action.x, y: result.action.y };
        if (result.action.type === 'click') {
          state.overlays = [
            ...state.overlays.filter((o) => o.kind !== 'ripple'),
            {
              id: `ripple-${Date.now()}`,
              kind: 'ripple',
              at: { x: result.action.x, y: result.action.y },
              color: 'sky',
            },
          ];
        }
      }

      state.status = 'acting';
      broadcastSnapshot();

      await inputController.executeAction(result.action, frame.bounds, () => controller.signal.aborted);
      if (controller.signal.aborted) {
        stepLog.status = 'paused';
        broadcastSnapshot();
        return;
      }

      stepLog.status = 'executed';
      appendAuditLog({
        mode: state.mode,
        provider: state.provider,
        event: 'action_executed',
        goal,
        actionType: result.action.type,
        label: 'label' in result.action ? result.action.label : undefined,
        safetyLevel: evaluation.level,
        latencyMs: result.latencyMs,
      });
      broadcastSnapshot();

      await new Promise((r) => setTimeout(r, 260));
    }

    if (!controller.signal.aborted) {
      state.status = 'idle';
      state.ghostCursor = null;
      broadcastSnapshot();
    }
  } catch (err) {
    if (controller.signal.aborted) return;
    const msg = err instanceof Error ? err.message : String(err);
    state.status = 'error';
    state.lastError = msg;
    state.assistantText = msg;
    state.ghostCursor = null;
    broadcastSnapshot();
  }
}

function ensureLiveBridgeIfConfigured(): void {
  if (
    config.providers.provider !== 'gemini' ||
    !config.providers.geminiUseLive ||
    !config.providers.geminiApiKey
  ) {
    return;
  }
  if (liveClient) return;

  const bounds = captureEngine.getPrimaryBounds();
  liveClient = new GeminiLiveClient(
    config.providers.geminiApiKey,
    'gemini-2.0-flash-exp',
    {
      onTranscript: (text) => {
        state.assistantText = text;
        speakIfEnabled(text);
        broadcastSnapshot();
      },
      onToolAction: (action, overlays, toolCallId) => {
        void (async () => {
          if (overlays.length > 0) state.overlays = overlays;
          const evalRes = evaluateActionSafety(action, state.mode, config.safety);
          if (evalRes.level === 'blocked') {
            liveClient?.sendToolResult(toolCallId, { ok: false, reason: evalRes.reason });
            broadcastSnapshot();
            return;
          }
          if (evalRes.level === 'review') {
            const ok = await waitForUserApproval(action, evalRes);
            if (!ok) {
              liveClient?.sendToolResult(toolCallId, { ok: false, reason: 'User rejected action' });
              return;
            }
          }
          if (action.type !== 'annotate' && action.type !== 'done') {
            state.status = 'acting';
            broadcastSnapshot();
            await inputController.executeAction(action, captureEngine.getPrimaryBounds(), () => false);
            state.status = 'listening';
          }
          liveClient?.sendToolResult(toolCallId, { ok: true });
          broadcastSnapshot();
        })();
      },
      onError: (err) => {
        state.lastError = err;
        broadcastSnapshot();
      },
      onClose: () => {
        liveClient = null;
      },
    }
  );
  liveClient.connect(state.mode, bounds.width, bounds.height);

  // Adaptive diff-gated streaming: polls at 4 FPS (250ms) with lightweight 768px keyframes,
  // enforcing Active Window Privacy Guard and only transmitting when SHA-1 frame pixels change.
  let frameInFlight = false;
  liveFrameTimer = setInterval(() => {
    if (frameInFlight) return;
    frameInFlight = true;
    void (async () => {
      try {
        const activeTitle = await inputController.getActiveWindowTitle();
        if (isSensitiveWindowTitle(activeTitle, config.safety).blocked) {
          stopActiveRun('paused_human', 'Privacy Guard paused live stream on sensitive window.');
          return;
        }
        const frame = await captureEngine.capturePrimary(768, 58);
        if (frame.changed) {
          liveClient?.sendScreenFrame(frame.jpegBase64);
        }
      } catch {
        // ignore transient frame errors
      } finally {
        frameInFlight = false;
      }
    })();
  }, 250);
}

function registerIpc(): void {
  ipcMain.handle('skydive:get-snapshot', () => ({ ...state }));
  ipcMain.handle('skydive:get-config', () => ({ ...config }));
  ipcMain.handle('skydive:save-config', (_evt, next: AppConfig) => {
    config = saveConfig(next);
    state.provider = config.providers.provider;
    broadcastSnapshot();
    return config;
  });

  ipcMain.handle('skydive:test-connection', (_evt, providerCfg: ProviderConfig) =>
    testProviderConnection(providerCfg)
  );

  ipcMain.handle('skydive:submit-prompt', (_evt, prompt: string) => {
    const trimmed = prompt.trim();
    if (!trimmed) return;
    void runGoalLoop(trimmed);
  });

  ipcMain.handle('skydive:run-overlay-demo', () => runOverlayDemoSequence());

  ipcMain.handle('skydive:set-mode', (_evt, mode: SessionMode) => {
    state.mode = mode;
    broadcastSnapshot();
  });

  ipcMain.handle('skydive:set-provider', (_evt, provider: ProviderId) => {
    state.provider = provider;
    config = saveConfig({
      ...config,
      providers: { ...config.providers, provider },
    });
    broadcastSnapshot();
  });

  ipcMain.handle('skydive:stop', (_evt, reason?: string) => {
    stopActiveRun('idle', reason ?? 'Session stopped.');
  });

  ipcMain.handle('skydive:clear-overlays', () => {
    state.overlays = [];
    state.ghostCursor = null;
    if (state.status === 'guiding') state.status = 'idle';
    broadcastSnapshot();
  });

  ipcMain.handle('skydive:resolve-approval', (_evt, approvalId: string, approved: boolean) => {
    if (state.pendingApproval?.id === approvalId && pendingApprovalResolver) {
      pendingApprovalResolver(approved);
    }
  });

  ipcMain.handle('skydive:open-settings', () => openSettingsWindow());
  ipcMain.handle('skydive:close-settings', () => settingsWin?.close());
  ipcMain.handle('skydive:open-external', (_evt, url: string) => {
    if (/^https?:\/\//i.test(url)) {
      return shell.openExternal(url);
    }
    return Promise.resolve();
  });

  ipcMain.handle('skydive:set-mic-state', (_evt, active: boolean, interimTranscript?: string) => {
    state.micActive = active;
    if (typeof interimTranscript === 'string') {
      state.transcript = interimTranscript;
    }
    if (active) {
      if (state.status === 'idle' || state.status === 'paused_human') {
        state.status = 'listening';
      }
      ensureLiveBridgeIfConfigured();
    } else {
      stopLiveBridge();
      if (state.status === 'listening') {
        state.status = 'idle';
      }
    }
    broadcastSnapshot();
  });

  ipcMain.handle('skydive:send-audio-chunk', (_evt, pcm16Base64: string) => {
    liveClient?.sendAudioChunk(pcm16Base64);
  });

  ipcMain.handle('skydive:escape-tap', () => {
    safetyGuard.notifyEscapeTap();
  });
}

function registerShortcuts(): void {
  globalShortcut.unregisterAll();
  try {
    globalShortcut.register(config.toggleHudShortcut, () => toggleHudVisibility());
  } catch {
    // shortcut may already be claimed
  }

  try {
    globalShortcut.register(config.emergencyStopShortcut, () => {
      stopActiveRun('idle', 'Emergency stop shortcut pressed.');
      state.overlays = [];
      broadcastSnapshot();
    });
  } catch {
    // ignore
  }
}

app.whenReady().then(() => {
  const modeArg = process.argv.find((a) => a.startsWith('--mode='));
  if (modeArg === '--mode=guide' || modeArg === '--mode=control') {
    state.mode = modeArg.split('=')[1] as SessionMode;
  }

  registerIpc();
  createOverlayWindow();
  createHudWindow();
  createTray();
  registerShortcuts();
  safetyGuard.start();

  screen.on('display-metrics-changed', () => syncOverlayToActiveDisplay());

  if (process.argv.includes('--settings')) {
    openSettingsWindow();
  }
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  safetyGuard.stop();
  stopLiveBridge();
  inputController.dispose();
  tray?.destroy();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
