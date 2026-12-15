import WebSocket from 'ws';
import {
  buildSystemPrompt,
  GEMINI_LIVE_TOOL_DECLARATIONS,
  type DesktopAction,
  type OverlayAnnotation,
  type SessionMode,
} from '@openskydive/shared';
import {
  buildHistorySummary,
  parseModelJson,
  type VisionStepInput,
  type VisionStepResult,
} from './types.js';

export async function runGeminiStep(input: VisionStepInput): Promise<VisionStepResult> {
  const { config, frame, goal, history, mode, signal } = input;
  if (!config.geminiApiKey) {
    throw new Error('Missing Gemini API key. Open Settings (⚙) or set GEMINI_API_KEY.');
  }

  const startedAt = Date.now();
  const model = config.geminiModel || 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(config.geminiApiKey)}`;

  const systemPrompt = buildSystemPrompt(mode, frame.bounds.width, frame.bounds.height);
  const userText = `USER GOAL: ${goal}\n\nRECENT HISTORY:\n${buildHistorySummary(history)}\n\nInspect the attached screenshot and return the single next JSON action.`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      generationConfig: {
        temperature: 0.15,
        responseMimeType: 'application/json',
      },
      contents: [
        {
          role: 'user',
          parts: [
            { text: userText },
            {
              inlineData: {
                mimeType: frame.mimeType,
                data: frame.jpegBase64,
              },
            },
          ],
        },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API ${res.status}: ${errText.slice(0, 260)}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };

  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
  const parsed = parseModelJson(text);
  return { ...parsed, latencyMs: Date.now() - startedAt };
}

export interface GeminiLiveCallbacks {
  onTranscript: (text: string) => void;
  onToolAction: (action: DesktopAction, overlays: OverlayAnnotation[], toolCallId: string) => void;
  onError: (err: string) => void;
  onClose: () => void;
}

/**
 * Bidirectional real-time WebSocket client for Gemini Live API.
 * Streams PCM16 16kHz microphone chunks and live JPEG screen frames directly
 * over a single persistent socket for ultra-low-latency desktop interaction.
 */
export class GeminiLiveClient {
  private ws: WebSocket | null = null;
  private isReady = false;

  constructor(
    private readonly apiKey: string,
    private readonly model: string,
    private readonly callbacks: GeminiLiveCallbacks
  ) {}

  public connect(mode: SessionMode, screenW: number, screenH: number): void {
    this.close();
    const endpoint =
      `wss://generativelanguage.googleapis.com/ws/` +
      `google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent` +
      `?key=${encodeURIComponent(this.apiKey)}`;

    const ws = new WebSocket(endpoint);
    this.ws = ws;

    ws.on('open', () => {
      const setupMsg = {
        setup: {
          model: `models/${this.model || 'gemini-2.0-flash-exp'}`,
          generationConfig: {
            responseModalities: ['TEXT'],
            temperature: 0.2,
          },
          systemInstruction: {
            parts: [{ text: buildSystemPrompt(mode, screenW, screenH) }],
          },
          tools: [{ functionDeclarations: GEMINI_LIVE_TOOL_DECLARATIONS }],
        },
      };
      ws.send(JSON.stringify(setupMsg));
      this.isReady = true;
    });

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          serverContent?: {
            modelTurn?: { parts?: Array<{ text?: string }> };
          };
          toolCall?: {
            functionCalls?: Array<{
              id: string;
              name: string;
              args?: Record<string, unknown>;
            }>;
          };
        };

        const parts = msg.serverContent?.modelTurn?.parts;
        if (parts) {
          const joined = parts.map((p) => p.text ?? '').join('').trim();
          if (joined) this.callbacks.onTranscript(joined);
        }

        const calls = msg.toolCall?.functionCalls;
        if (calls) {
          for (const call of calls) {
            if (call.name === 'desktop_action' && call.args) {
              let overlays: OverlayAnnotation[] = [];
              if (typeof call.args.overlaysJson === 'string') {
                try {
                  overlays = JSON.parse(call.args.overlaysJson) as OverlayAnnotation[];
                } catch {
                  overlays = [];
                }
              }
              const action = call.args as unknown as DesktopAction;
              this.callbacks.onToolAction(action, overlays, call.id);
            }
          }
        }
      } catch {
        // ignore non-JSON frames
      }
    });

    ws.on('error', (err) => {
      this.callbacks.onError(err.message);
    });

    ws.on('close', () => {
      this.isReady = false;
      this.callbacks.onClose();
    });
  }

  public sendScreenFrame(jpegBase64: string): void {
    if (!this.ws || !this.isReady || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(
      JSON.stringify({
        realtimeInput: {
          mediaChunks: [{ mimeType: 'image/jpeg', data: jpegBase64 }],
        },
      })
    );
  }

  public sendAudioChunk(pcm16Base64: string): void {
    if (!this.ws || !this.isReady || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(
      JSON.stringify({
        realtimeInput: {
          mediaChunks: [{ mimeType: 'audio/pcm;rate=16000', data: pcm16Base64 }],
        },
      })
    );
  }

  public sendToolResult(toolCallId: string, result: Record<string, unknown>): void {
    if (!this.ws || !this.isReady || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(
      JSON.stringify({
        toolResponse: {
          functionResponses: [
            {
              id: toolCallId,
              name: 'desktop_action',
              response: result,
            },
          ],
        },
      })
    );
  }

  public close(): void {
    this.isReady = false;
    try {
      this.ws?.close();
    } catch {
      // ignore
    }
    this.ws = null;
  }
}
