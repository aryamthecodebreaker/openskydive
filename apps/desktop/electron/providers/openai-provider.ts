import { buildSystemPrompt } from '@openskydive/shared';
import {
  buildHistorySummary,
  parseModelJson,
  type VisionStepInput,
  type VisionStepResult,
} from './types.js';

export async function runOpenAiStep(input: VisionStepInput): Promise<VisionStepResult> {
  const { config, frame, goal, history, mode, signal } = input;
  if (!config.openaiApiKey) {
    throw new Error('Missing OpenAI API key. Open Settings (⚙) or set OPENAI_API_KEY.');
  }

  const startedAt = Date.now();
  const baseUrl = (config.openaiBaseUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
  const model = config.openaiModel || 'gpt-4.1';
  const systemPrompt = buildSystemPrompt(mode, frame.bounds.width, frame.bounds.height);
  const userText = `USER GOAL: ${goal}\n\nRECENT HISTORY:\n${buildHistorySummary(history)}\n\nInspect the attached screenshot and return the single next JSON action.`;

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.openaiApiKey}`,
    },
    signal,
    body: JSON.stringify({
      model,
      temperature: 0.15,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: [
            { type: 'text', text: userText },
            {
              type: 'image_url',
              image_url: {
                url: `data:${frame.mimeType};base64,${frame.jpegBase64}`,
                detail: 'high',
              },
            },
          ],
        },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenAI API ${res.status}: ${errText.slice(0, 260)}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  const text = data.choices?.[0]?.message?.content ?? '';
  const parsed = parseModelJson(text);
  return { ...parsed, latencyMs: Date.now() - startedAt };
}
