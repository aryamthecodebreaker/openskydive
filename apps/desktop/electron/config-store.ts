import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DEFAULT_APP_CONFIG, type AppConfig } from '@openskydive/shared';

const CONFIG_DIR = path.join(os.homedir(), '.openskydive');
const CONFIG_PATH = path.join(CONFIG_DIR, 'config.json');

export function getConfigPath(): string {
  return CONFIG_PATH;
}

export function loadConfig(): AppConfig {
  let fileConfig: Partial<AppConfig> = {};

  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
      fileConfig = JSON.parse(raw) as Partial<AppConfig>;
    }
  } catch {
    fileConfig = {};
  }

  const merged: AppConfig = {
    ...DEFAULT_APP_CONFIG,
    ...fileConfig,
    providers: {
      ...DEFAULT_APP_CONFIG.providers,
      ...(fileConfig.providers ?? {}),
    },
    safety: {
      ...DEFAULT_APP_CONFIG.safety,
      ...(fileConfig.safety ?? {}),
    },
  };

  // Respect environment variables when local config keys are empty
  if (!merged.providers.geminiApiKey && process.env.GEMINI_API_KEY) {
    merged.providers.geminiApiKey = process.env.GEMINI_API_KEY;
  }
  if (!merged.providers.openaiApiKey && process.env.OPENAI_API_KEY) {
    merged.providers.openaiApiKey = process.env.OPENAI_API_KEY;
  }
  if (!merged.providers.anthropicApiKey && process.env.ANTHROPIC_API_KEY) {
    merged.providers.anthropicApiKey = process.env.ANTHROPIC_API_KEY;
  }
  if (process.env.OLLAMA_HOST) {
    merged.providers.ollamaBaseUrl = process.env.OLLAMA_HOST;
  }

  return merged;
}

export function saveConfig(next: AppConfig): AppConfig {
  fs.mkdirSync(CONFIG_DIR, { recursive: true });
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(next, null, 2), { encoding: 'utf8', mode: 0o600 });
  return next;
}
