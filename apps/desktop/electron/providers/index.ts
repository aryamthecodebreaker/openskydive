import { runAnthropicStep } from './anthropic-provider.js';
import { GeminiLiveClient, runGeminiStep } from './gemini-provider.js';
import { runOllamaStep } from './ollama-provider.js';
import { runOpenAiStep } from './openai-provider.js';
import type { VisionStepInput, VisionStepResult } from './types.js';

export { GeminiLiveClient };
export type { VisionStepInput, VisionStepResult };

export async function runVisionStep(input: VisionStepInput): Promise<VisionStepResult> {
  switch (input.config.provider) {
    case 'gemini':
      return runGeminiStep(input);
    case 'openai':
      return runOpenAiStep(input);
    case 'anthropic':
      return runAnthropicStep(input);
    case 'ollama':
      return runOllamaStep(input);
    default:
      throw new Error(`Unsupported provider: ${String(input.config.provider)}`);
  }
}
