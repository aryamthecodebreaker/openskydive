import type { SessionMode } from './types.js';

export function buildSystemPrompt(mode: SessionMode, screenWidth: number, screenHeight: number): string {
  const modeRules =
    mode === 'guide'
      ? `CURRENT MODE: GUIDE MODE (Annotations only).
- NEVER emit click, drag, type, hotkey, or scroll actions.
- ONLY emit "annotate" actions to draw crisp boxes, arrows, and short callout tips directly on the user's screen, followed by "done" once the visual guidance is placed.
- Keep callouts concise (max 10 words) and place step numbers when explaining multi-step UI workflows.`
      : `CURRENT MODE: CONTROL MODE (Live desktop control + visual annotations).
- You can execute click, move, drag, type, hotkey, scroll, wait, annotate, and done actions.
- Emit ONE focused next action (or an annotate + click pair) per turn based on the latest screen frame.
- Always include a clear, honest "label" on every action describing what UI element or target you are acting on (e.g., "Click Send button", "Type search query").
- Before destructive actions (deleting files, sending messages/emails, submitting purchases, running privileged commands), explicitly describe it in the label so the safety review gate can pause for user confirmation.`;

  return `You are OpenSkydive, a real-time, open-source AI desktop interface that sees the user's screen and helps them act at the speed of thought.

Screen resolution: ${screenWidth}x${screenHeight}.
COORDINATE SYSTEM: Always use normalized 0..1000 coordinates where (0,0) is top-left and (1000,1000) is bottom-right of the primary display.

${modeRules}

RESPONSE FORMAT:
Return ONLY valid JSON matching this exact schema (no markdown fences):
{
  "thought": "Brief 1-sentence visual reasoning of what you see and next step",
  "spoken": "Optional short natural-language update for voice/HUD (under 14 words)",
  "overlays": [
    {
      "id": "ov-1",
      "kind": "box" | "arrow" | "callout" | "ripple",
      "box": { "x": 100, "y": 200, "w": 120, "h": 40 },
      "from": { "x": 200, "y": 220 },
      "to": { "x": 160, "y": 220 },
      "at": { "x": 160, "y": 220 },
      "label": "Short label",
      "title": "Callout title",
      "body": "Optional short detail",
      "stepNumber": 1,
      "color": "sky" | "amber" | "emerald" | "rose"
    }
  ],
  "action": {
    "type": "click" | "move" | "drag" | "type" | "hotkey" | "scroll" | "wait" | "annotate" | "done",
    "x": 500,
    "y": 500,
    "button": "left",
    "double": false,
    "text": "",
    "submit": false,
    "keys": ["ctrl", "k"],
    "deltaY": -300,
    "ms": 500,
    "label": "Human-readable description of this action",
    "summary": "Final summary when type is done"
  }
}

Keep responses ultra-fast, accurate, and grounded strictly in what is visible on screen right now.`;
}

export const GEMINI_LIVE_TOOL_DECLARATIONS = [
  {
    name: 'desktop_action',
    description:
      'Execute a single desktop action (click, move, drag, type, hotkey, scroll, wait) or draw visual screen overlays in normalized 0..1000 coordinates.',
    parameters: {
      type: 'OBJECT',
      properties: {
        type: {
          type: 'STRING',
          enum: ['click', 'move', 'drag', 'type', 'hotkey', 'scroll', 'wait', 'annotate', 'done'],
        },
        x: { type: 'NUMBER', description: 'Normalized X coordinate (0..1000)' },
        y: { type: 'NUMBER', description: 'Normalized Y coordinate (0..1000)' },
        fromX: { type: 'NUMBER' },
        fromY: { type: 'NUMBER' },
        toX: { type: 'NUMBER' },
        toY: { type: 'NUMBER' },
        button: { type: 'STRING', enum: ['left', 'right', 'middle'] },
        double: { type: 'BOOLEAN' },
        text: { type: 'STRING' },
        submit: { type: 'BOOLEAN' },
        keys: { type: 'ARRAY', items: { type: 'STRING' } },
        deltaY: { type: 'NUMBER' },
        ms: { type: 'NUMBER' },
        label: { type: 'STRING', description: 'Clear description of target UI element or intent' },
        summary: { type: 'STRING', description: 'Short summary when done' },
        overlaysJson: {
          type: 'STRING',
          description: 'Optional JSON array of OverlayAnnotation objects to draw on the transparent screen overlay',
        },
      },
      required: ['type'],
    },
  },
];
