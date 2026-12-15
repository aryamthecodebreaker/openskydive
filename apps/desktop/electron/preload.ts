import { contextBridge, ipcRenderer } from 'electron';
import type {
  AppConfig,
  ProviderConfig,
  ProviderId,
  SessionMode,
  SessionSnapshot,
} from '@openskydive/shared';
import type { ConnectionTestResult } from './providers/health.js';

export interface OpenSkydiveBridge {
  getSnapshot: () => Promise<SessionSnapshot>;
  getConfig: () => Promise<AppConfig>;
  saveConfig: (cfg: AppConfig) => Promise<AppConfig>;
  testConnection: (cfg: ProviderConfig) => Promise<ConnectionTestResult>;
  submitPrompt: (prompt: string) => Promise<void>;
  runOverlayDemo: () => Promise<void>;
  setMode: (mode: SessionMode) => Promise<void>;
  setProvider: (provider: ProviderId) => Promise<void>;
  stopSession: (reason?: string) => Promise<void>;
  clearOverlays: () => Promise<void>;
  resolveApproval: (approvalId: string, approved: boolean) => Promise<void>;
  openSettings: () => Promise<void>;
  closeSettings: () => Promise<void>;
  openExternal: (url: string) => Promise<void>;
  setMicState: (active: boolean, interimTranscript?: string) => Promise<void>;
  sendAudioChunk: (pcm16Base64: string) => Promise<void>;
  notifyEscapeTap: () => Promise<void>;
  onSnapshot: (cb: (snap: SessionSnapshot) => void) => () => void;
  onSpeakText: (cb: (text: string) => void) => () => void;
}

const api: OpenSkydiveBridge = {
  getSnapshot: () => ipcRenderer.invoke('skydive:get-snapshot'),
  getConfig: () => ipcRenderer.invoke('skydive:get-config'),
  saveConfig: (cfg) => ipcRenderer.invoke('skydive:save-config', cfg),
  testConnection: (cfg) => ipcRenderer.invoke('skydive:test-connection', cfg),
  submitPrompt: (prompt) => ipcRenderer.invoke('skydive:submit-prompt', prompt),
  runOverlayDemo: () => ipcRenderer.invoke('skydive:run-overlay-demo'),
  setMode: (mode) => ipcRenderer.invoke('skydive:set-mode', mode),
  setProvider: (provider) => ipcRenderer.invoke('skydive:set-provider', provider),
  stopSession: (reason) => ipcRenderer.invoke('skydive:stop', reason),
  clearOverlays: () => ipcRenderer.invoke('skydive:clear-overlays'),
  resolveApproval: (approvalId, approved) =>
    ipcRenderer.invoke('skydive:resolve-approval', approvalId, approved),
  openSettings: () => ipcRenderer.invoke('skydive:open-settings'),
  closeSettings: () => ipcRenderer.invoke('skydive:close-settings'),
  openExternal: (url) => ipcRenderer.invoke('skydive:open-external', url),
  setMicState: (active, interimTranscript) =>
    ipcRenderer.invoke('skydive:set-mic-state', active, interimTranscript),
  sendAudioChunk: (pcm16Base64) => ipcRenderer.invoke('skydive:send-audio-chunk', pcm16Base64),
  notifyEscapeTap: () => ipcRenderer.invoke('skydive:escape-tap'),
  onSnapshot: (cb) => {
    const listener = (_evt: Electron.IpcRendererEvent, snap: SessionSnapshot) => cb(snap);
    ipcRenderer.on('skydive:snapshot', listener);
    return () => ipcRenderer.removeListener('skydive:snapshot', listener);
  },
  onSpeakText: (cb) => {
    const listener = (_evt: Electron.IpcRendererEvent, text: string) => cb(text);
    ipcRenderer.on('skydive:speak', listener);
    return () => ipcRenderer.removeListener('skydive:speak', listener);
  },
};

contextBridge.exposeInMainWorld('skydive', api);
