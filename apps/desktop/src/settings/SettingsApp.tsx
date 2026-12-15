import React, { useEffect, useState } from 'react';
import { Check, ExternalLink, Loader2, Shield, Sparkles, Wifi } from 'lucide-react';
import type { AppConfig, ProviderId } from '@openskydive/shared';
import type { ConnectionTestResult } from '../../electron/providers/health';

export function SettingsApp() {
  const [cfg, setCfg] = useState<AppConfig | null>(null);
  const [saved, setSaved] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<ConnectionTestResult | null>(null);

  useEffect(() => {
    void window.skydive.getConfig().then(setCfg);
  }, []);

  if (!cfg) return null;

  const updateProvider = <K extends keyof AppConfig['providers']>(
    key: K,
    value: AppConfig['providers'][K]
  ) => {
    setCfg({ ...cfg, providers: { ...cfg.providers, [key]: value } });
    setSaved(false);
    setTestResult(null);
  };

  const updateSafety = <K extends keyof AppConfig['safety']>(
    key: K,
    value: AppConfig['safety'][K]
  ) => {
    setCfg({ ...cfg, safety: { ...cfg.safety, [key]: value } });
    setSaved(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated = await window.skydive.saveConfig(cfg);
    setCfg(updated);
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await window.skydive.testConnection(cfg.providers);
      setTestResult(res);
    } finally {
      setTesting(false);
    }
  };

  return (
    <form className="settings-page" onSubmit={handleSave}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18, gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 19, fontWeight: 700, letterSpacing: '-0.02em' }}>OpenSkydive Settings</h1>
          <p style={{ fontSize: 12.5, color: '#8f9bb0', marginTop: 2 }}>
            Bring your own API key or connect a local Ollama vision model. Keys stay in ~/.openskydive/config.json.
          </p>
        </div>
        <button type="submit" className="icon-btn primary" style={{ padding: '0 14px', flexShrink: 0 }}>
          {saved ? <Check size={14} /> : null}
          {saved ? 'Saved' : 'Save Changes'}
        </button>
      </div>

      <div className="settings-card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, fontSize: 13.5 }}>
            <Sparkles size={15} color="#38bdf8" /> AI Model Provider (BYOK)
          </div>
          <button
            type="button"
            className="icon-btn"
            style={{ height: 30, fontSize: 12, padding: '0 11px' }}
            onClick={() => void handleTest()}
            disabled={testing}
          >
            {testing ? <Loader2 size={13} /> : <Wifi size={13} />}
            {testing ? 'Testing…' : 'Test Connection'}
          </button>
        </div>

        <div className="settings-field">
          <label>Active Provider</label>
          <select
            value={cfg.providers.provider}
            onChange={(e) => updateProvider('provider', e.target.value as ProviderId)}
          >
            <option value="gemini">Google Gemini (Live WebSocket + 2.5 Flash Vision)</option>
            <option value="openai">OpenAI / OpenAI-Compatible (GPT-4.1 / OpenRouter)</option>
            <option value="anthropic">Anthropic Claude (Sonnet 4 Vision)</option>
            <option value="ollama">Local Ollama (100% Private — Qwen2.5-VL / Llama 3.2 Vision)</option>
          </select>
        </div>

        {cfg.providers.provider === 'gemini' && (
          <>
            <div className="settings-field">
              <label>Gemini API Key (or set GEMINI_API_KEY env var)</label>
              <input
                type="password"
                value={cfg.providers.geminiApiKey}
                onChange={(e) => updateProvider('geminiApiKey', e.target.value)}
                placeholder="AIza..."
              />
            </div>
            <div className="settings-field">
              <label>Model</label>
              <input
                value={cfg.providers.geminiModel}
                onChange={(e) => updateProvider('geminiModel', e.target.value)}
              />
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: '#cbd5e1' }}>
              <input
                type="checkbox"
                checked={cfg.providers.geminiUseLive}
                onChange={(e) => updateProvider('geminiUseLive', e.target.checked)}
              />
              Use Gemini Live bidirectional WebSocket when microphone is active
            </label>
          </>
        )}

        {cfg.providers.provider === 'openai' && (
          <>
            <div className="settings-field">
              <label>OpenAI API Key (or set OPENAI_API_KEY)</label>
              <input
                type="password"
                value={cfg.providers.openaiApiKey}
                onChange={(e) => updateProvider('openaiApiKey', e.target.value)}
                placeholder="sk-..."
              />
            </div>
            <div className="settings-field">
              <label>Model</label>
              <input
                value={cfg.providers.openaiModel}
                onChange={(e) => updateProvider('openaiModel', e.target.value)}
              />
            </div>
            <div className="settings-field">
              <label>Base URL (supports OpenRouter, Groq, vLLM)</label>
              <input
                value={cfg.providers.openaiBaseUrl}
                onChange={(e) => updateProvider('openaiBaseUrl', e.target.value)}
              />
            </div>
          </>
        )}

        {cfg.providers.provider === 'anthropic' && (
          <>
            <div className="settings-field">
              <label>Anthropic API Key (or set ANTHROPIC_API_KEY)</label>
              <input
                type="password"
                value={cfg.providers.anthropicApiKey}
                onChange={(e) => updateProvider('anthropicApiKey', e.target.value)}
                placeholder="sk-ant-..."
              />
            </div>
            <div className="settings-field">
              <label>Model</label>
              <input
                value={cfg.providers.anthropicModel}
                onChange={(e) => updateProvider('anthropicModel', e.target.value)}
              />
            </div>
          </>
        )}

        {cfg.providers.provider === 'ollama' && (
          <>
            <div className="settings-field">
              <label>Ollama Host URL</label>
              <input
                value={cfg.providers.ollamaBaseUrl}
                onChange={(e) => updateProvider('ollamaBaseUrl', e.target.value)}
              />
            </div>
            <div className="settings-field">
              <label>Local Vision Model (3b recommended for 16 GB laptops)</label>
              <input
                value={cfg.providers.ollamaModel}
                onChange={(e) => updateProvider('ollamaModel', e.target.value)}
                placeholder="qwen2.5vl:3b"
              />
            </div>
          </>
        )}

        {testResult && (
          <div
            style={{
              marginTop: 12,
              padding: '10px 12px',
              borderRadius: 10,
              border: `1px solid ${testResult.ok ? 'rgba(52,211,153,0.45)' : 'rgba(251,113,133,0.45)'}`,
              background: testResult.ok ? 'rgba(52,211,153,0.1)' : 'rgba(251,113,133,0.1)',
              fontSize: 12,
              color: testResult.ok ? '#a7f3d0' : '#fecdd3',
            }}
          >
            <div>
              {testResult.message} {testResult.latencyMs ? `(${testResult.latencyMs}ms)` : ''}
            </div>
            {testResult.discoveredModels && testResult.discoveredModels.length > 0 && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                {testResult.discoveredModels.slice(0, 8).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => updateProvider('ollamaModel', m)}
                    style={{
                      border: '1px solid rgba(255,255,255,0.2)',
                      background: cfg.providers.ollamaModel === m ? '#38bdf8' : 'rgba(0,0,0,0.35)',
                      color: cfg.providers.ollamaModel === m ? '#061019' : '#e2e8f0',
                      borderRadius: 999,
                      padding: '3px 9px',
                      fontSize: 11,
                      fontFamily: 'JetBrains Mono, monospace',
                      cursor: 'pointer',
                    }}
                  >
                    {m}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="settings-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14, fontWeight: 600, fontSize: 13.5 }}>
          <Shield size={15} color="#34d399" /> Human-First Safety Controls
        </div>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: '#cbd5e1', marginBottom: 10 }}>
          <input
            type="checkbox"
            checked={cfg.safety.mouseEscapeEnabled}
            onChange={(e) => updateSafety('mouseEscapeEnabled', e.target.checked)}
          />
          Mouse Escape — immediately yield control if I physically move my mouse
        </label>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: '#cbd5e1', marginBottom: 10 }}>
          <input
            type="checkbox"
            checked={cfg.safety.doubleEscKillEnabled}
            onChange={(e) => updateSafety('doubleEscKillEnabled', e.target.checked)}
          />
          Double-tap Escape kill switch — abort session and clear screen overlays
        </label>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: '#cbd5e1', marginBottom: 12 }}>
          <input
            type="checkbox"
            checked={cfg.safety.confirmSensitiveActions}
            onChange={(e) => updateSafety('confirmSensitiveActions', e.target.checked)}
          />
          Pause for approval before deletes, outbound sends, payments, or privileged commands
        </label>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: '#cbd5e1', marginBottom: 10 }}>
          <input
            type="checkbox"
            checked={cfg.safety.privacyGuardEnabled}
            onChange={(e) => updateSafety('privacyGuardEnabled', e.target.checked)}
          />
          Active Window Privacy Guard — auto-pause capture on password managers &amp; security dialogs
        </label>

        <div className="settings-field">
          <label>Excluded window titles (comma-separated)</label>
          <input
            value={cfg.safety.excludedWindowPatterns.join(', ')}
            onChange={(e) =>
              updateSafety(
                'excludedWindowPatterns',
                e.target.value
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean)
              )
            }
          />
        </div>

        <div className="settings-field">
          <label>Mouse Escape Sensitivity (pixels): {cfg.safety.mouseEscapeThresholdPx}px</label>
          <input
            type="range"
            min={16}
            max={96}
            value={cfg.safety.mouseEscapeThresholdPx}
            onChange={(e) => updateSafety('mouseEscapeThresholdPx', Number(e.target.value))}
          />
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, color: '#7f8a9e' }}>
        <span>OpenSkydive v0.2.1 · MIT Open Source</span>
        <button
          type="button"
          className="icon-btn"
          style={{ height: 30, fontSize: 12 }}
          onClick={() =>
            void window.skydive.openExternal(
              'https://github.com/aryamthecodebreaker/openskydive/issues/new'
            )
          }
        >
          <ExternalLink size={12} /> Report a bug on GitHub
        </button>
      </div>
    </form>
  );
}
