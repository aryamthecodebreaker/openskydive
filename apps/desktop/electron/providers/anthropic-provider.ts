import { buildSystemPrompt } from '@openskydive/shared';
import {
  buildHistorySummary,
  parseModelJson,
  type VisionStepInput,
  type VisionStepResult,
} from './types.js';

export async function runAnthropicStep(input: VisionStepInput): Promise<VisionStepResult> {
  const { config, frame, goal, history, mode, signal } = input;
  if (!config.anthropicApiKey) {
    throw new Error('Missing Anthropic API key. Open Settings (⚙) or set ANTHROPIC_API_KEY.');
  }

  const startedAt = Date.now();
  const model = config.anthropicModel || 'claude-sonnet-4-20250514';
  const systemPrompt = buildSystemPrompt(mode, frame.bounds.width, frame.bounds.height);
  const userText = `USER GOAL: ${goal}\n\nRECENT HISTORY:\n${buildHistorySummary(history)}\n\nInspect the attached screenshot and return ONLY valid JSON matching the schema.`;

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': config.anthropicApiKey,
      'anthropic-version': '2023-06-01',
    },
    signal,
    body: JSON.stringify({
      model,
      max_tokens: 1024,
      temperature: 0.15,
      system: systemPrompt,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image',
              source: {
                type: 'base64',
                media_type: frame.mimeType,
                data: frame.jpegBase64,
              },
            },
            { type: 'text', text: userText },
          ],
        },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Anthropic API ${res.status}: ${errText.slice(0, 260)}`);
  }

  const data = (await res.json()) as {
    content?: Array<{ type: string; text?: string }>;
  };

  const text = data.content?.find((c) => c.type === 'text')?.text ?? '';
  const parsed = parseModelJson(text);
  return { ...parsed, latencyMs: Date.now() - startedAt };
}
