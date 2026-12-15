import { buildSystemPrompt } from '@openskydive/shared';
import {
  buildHistorySummary,
  parseModelJson,
  type VisionStepInput,
  type VisionStepResult,
} from './types.js';

export async function runOllamaStep(input: VisionStepInput): Promise<VisionStepResult> {
  const { config, frame, goal, history, mode, signal } = input;
  const startedAt = Date.now();
  const baseUrl = (config.ollamaBaseUrl || 'http://127.0.0.1:11434').replace(/\/$/, '');
  const model = config.ollamaModel || 'qwen2.5vl:7b';
  const systemPrompt = buildSystemPrompt(mode, frame.bounds.width, frame.bounds.height);
  const userText = `USER GOAL: ${goal}\n\nRECENT HISTORY:\n${buildHistorySummary(history)}\n\nInspect the attached screenshot and return ONLY valid JSON matching the schema.`;

  const res = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      model,
      stream: false,
      format: 'json',
      options: { temperature: 0.15 },
      messages: [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: userText,
          images: [frame.jpegBase64],
        },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(
      `Ollama error ${res.status} at ${baseUrl}. Make sure Ollama is running and "${model}" is pulled. Details: ${errText.slice(0, 180)}`
    );
  }

  const data = (await res.json()) as {
    message?: { content?: string };
  };

  const text = data.message?.content ?? '';
  const parsed = parseModelJson(text);
  return { ...parsed, latencyMs: Date.now() - startedAt };
}
