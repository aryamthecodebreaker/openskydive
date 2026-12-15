import type { ProviderConfig } from '@openskydive/shared';

export interface ConnectionTestResult {
  ok: boolean;
  message: string;
  latencyMs: number;
  discoveredModels?: string[];
}

export async function testProviderConnection(
  cfg: ProviderConfig
): Promise<ConnectionTestResult> {
  const startedAt = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    if (cfg.provider === 'gemini') {
      if (!cfg.geminiApiKey.trim()) {
        return { ok: false, message: 'Enter a Gemini API key first.', latencyMs: 0 };
      }
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?pageSize=5&key=${encodeURIComponent(cfg.geminiApiKey.trim())}`,
        { signal: controller.signal }
      );
      if (!res.ok) {
        return {
          ok: false,
          message: `Gemini rejected the key (HTTP ${res.status}).`,
          latencyMs: Date.now() - startedAt,
        };
      }
      return {
        ok: true,
        message: `Connected to Google Gemini (${cfg.geminiModel}).`,
        latencyMs: Date.now() - startedAt,
      };
    }

    if (cfg.provider === 'openai') {
      if (!cfg.openaiApiKey.trim()) {
        return { ok: false, message: 'Enter an OpenAI / compatible API key first.', latencyMs: 0 };
      }
      const base = (cfg.openaiBaseUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
      const res = await fetch(`${base}/models`, {
        headers: { Authorization: `Bearer ${cfg.openaiApiKey.trim()}` },
        signal: controller.signal,
      });
      if (!res.ok) {
        return {
          ok: false,
          message: `Endpoint returned HTTP ${res.status}. Verify API key and Base URL.`,
          latencyMs: Date.now() - startedAt,
        };
      }
      return {
        ok: true,
        message: `Connected to ${base} (${cfg.openaiModel}).`,
        latencyMs: Date.now() - startedAt,
      };
    }

    if (cfg.provider === 'anthropic') {
      if (!cfg.anthropicApiKey.trim()) {
        return { ok: false, message: 'Enter an Anthropic API key first.', latencyMs: 0 };
      }
      const res = await fetch('https://api.anthropic.com/v1/models', {
        headers: {
          'x-api-key': cfg.anthropicApiKey.trim(),
          'anthropic-version': '2023-06-01',
        },
        signal: controller.signal,
      });
      if (!res.ok) {
        return {
          ok: false,
          message: `Anthropic rejected the key (HTTP ${res.status}).`,
          latencyMs: Date.now() - startedAt,
        };
      }
      return {
        ok: true,
        message: `Connected to Anthropic Claude (${cfg.anthropicModel}).`,
        latencyMs: Date.now() - startedAt,
      };
    }

    // Ollama local discovery
    const base = (cfg.ollamaBaseUrl || 'http://127.0.0.1:11434').replace(/\/$/, '');
    const res = await fetch(`${base}/api/tags`, { signal: controller.signal });
    if (!res.ok) {
      return {
        ok: false,
        message: `Ollama responded with HTTP ${res.status} at ${base}.`,
        latencyMs: Date.now() - startedAt,
      };
    }
    const body = (await res.json()) as { models?: Array<{ name: string }> };
    const models = (body.models ?? []).map((m) => m.name);
    return {
      ok: true,
      message:
        models.length > 0
          ? `Connected to Ollama (${models.length} local model${models.length === 1 ? '' : 's'} found).`
          : 'Connected to Ollama, but no models are pulled yet (run `ollama pull qwen2.5vl:3b`).',
      latencyMs: Date.now() - startedAt,
      discoveredModels: models,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      message:
        cfg.provider === 'ollama'
          ? `Could not reach Ollama at ${cfg.ollamaBaseUrl}. Is Ollama running? (${msg})`
          : `Connection failed: ${msg}`,
      latencyMs: Date.now() - startedAt,
    };
  } finally {
    clearTimeout(timer);
  }
}
