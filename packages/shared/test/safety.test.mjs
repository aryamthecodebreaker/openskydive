import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSystemPrompt,
  clampNormalized,
  DEFAULT_APP_CONFIG,
  didHumanMoveMouse,
  evaluateActionSafety,
  GEMINI_LIVE_TOOL_DECLARATIONS,
  isSensitiveWindowTitle,
  normalizeHotkey,
} from '../dist/index.js';

test('Guide Mode blocks every physical OS input action and allows annotate/wait/done', () => {
  const blockedActions = [
    { type: 'click', x: 500, y: 500, label: 'Click Compose' },
    { type: 'move', x: 200, y: 300 },
    { type: 'drag', fromX: 100, fromY: 100, toX: 200, toY: 200 },
    { type: 'type', text: 'hello world' },
    { type: 'hotkey', keys: ['ctrl', 'c'] },
    { type: 'scroll', x: 500, y: 500, deltaY: -120 },
  ];

  for (const act of blockedActions) {
    const decision = evaluateActionSafety(act, 'guide', DEFAULT_APP_CONFIG.safety);
    assert.equal(decision.level, 'blocked', `Expected ${act.type} to be blocked in Guide Mode`);
    assert.equal(decision.category, 'control_disabled');
  }

  for (const safeAct of [
    { type: 'annotate', overlays: [{ id: '1', kind: 'ripple', at: { x: 500, y: 500 } }] },
    { type: 'wait', ms: 300 },
    { type: 'done', summary: 'Guides placed' },
  ]) {
    const decision = evaluateActionSafety(safeAct, 'guide', DEFAULT_APP_CONFIG.safety);
    assert.equal(decision.level, 'safe');
  }
});

test('Control Mode flags destructive deletes, outbound messages, payments, privileged commands, and credentials', () => {
  const cases = [
    { action: { type: 'type', text: 'rm -rf ./important-folder' }, category: 'delete' },
    { action: { type: 'type', text: 'Remove-Item C:\\data -Recurse' }, category: 'delete' },
    { action: { type: 'click', x: 820, y: 900, label: 'Click Send email button' }, category: 'send' },
    { action: { type: 'click', x: 700, y: 600, label: 'Click Pay now checkout' }, category: 'payment' },
    { action: { type: 'type', text: 'sudo chmod 777 /etc/hosts' }, category: 'system' },
    { action: { type: 'type', text: 'enter my password here' }, category: 'credential' },
    { action: { type: 'hotkey', keys: ['Shift', 'Delete'] }, category: 'delete' },
    { action: { type: 'hotkey', keys: ['Alt', 'F4'] }, category: 'delete' },
  ];

  for (const c of cases) {
    const res = evaluateActionSafety(c.action, 'control', DEFAULT_APP_CONFIG.safety);
    assert.equal(res.level, 'review', `Expected review for ${JSON.stringify(c.action)}`);
    assert.equal(res.category, c.category);
    assert.ok(res.reason && res.reason.length > 5);
  }
});

test('Control Mode permits benign navigation and typing without friction', () => {
  const benign = [
    { type: 'click', x: 120, y: 240, label: 'Open Layers panel' },
    { type: 'type', text: 'OpenSkydive release notes', label: 'Search docs' },
    { type: 'hotkey', keys: ['Ctrl', 'K'], label: 'Open command palette' },
    { type: 'scroll', x: 500, y: 500, deltaY: -240, label: 'Scroll feed down' },
  ];
  for (const act of benign) {
    const res = evaluateActionSafety(act, 'control', DEFAULT_APP_CONFIG.safety);
    assert.equal(res.level, 'safe');
  }
});

test('Disabling confirmSensitiveActions skips review gate in Control Mode (still respects Guide Mode)', () => {
  const relaxed = { ...DEFAULT_APP_CONFIG.safety, confirmSensitiveActions: false };
  const controlRes = evaluateActionSafety(
    { type: 'type', text: 'rm -rf ./tmp' },
    'control',
    relaxed
  );
  assert.equal(controlRes.level, 'safe');

  const guideRes = evaluateActionSafety(
    { type: 'type', text: 'rm -rf ./tmp' },
    'guide',
    relaxed
  );
  assert.equal(guideRes.level, 'blocked');
});

test('Mouse Escape detects physical user mouse displacement above threshold', () => {
  assert.equal(didHumanMoveMouse({ x: 500, y: 500 }, { x: 510, y: 505 }, 32), false);
  assert.equal(didHumanMoveMouse({ x: 500, y: 500 }, { x: 532, y: 500 }, 32), false);
  assert.equal(didHumanMoveMouse({ x: 500, y: 500 }, { x: 533, y: 500 }, 32), true);
  assert.equal(didHumanMoveMouse({ x: 500, y: 500 }, { x: 470, y: 470 }, 32), true);
  assert.equal(didHumanMoveMouse(null, { x: 540, y: 500 }, 32), false);
});

test('Active Window Privacy Guard blocks password managers and security dialogs', () => {
  assert.deepEqual(isSensitiveWindowTitle('1Password — Personal Vault', DEFAULT_APP_CONFIG.safety), {
    blocked: true,
    matchedPattern: '1password',
  });
  assert.deepEqual(isSensitiveWindowTitle('Windows Security', DEFAULT_APP_CONFIG.safety), {
    blocked: true,
    matchedPattern: 'windows security',
  });
  assert.deepEqual(isSensitiveWindowTitle('Bitwarden Desktop', DEFAULT_APP_CONFIG.safety), {
    blocked: true,
    matchedPattern: 'bitwarden',
  });
  assert.deepEqual(isSensitiveWindowTitle('Visual Studio Code — main.ts', DEFAULT_APP_CONFIG.safety), {
    blocked: false,
  });
  assert.deepEqual(
    isSensitiveWindowTitle('1Password', { ...DEFAULT_APP_CONFIG.safety, privacyGuardEnabled: false }),
    { blocked: false }
  );
});

test('clampNormalized and normalizeHotkey handle boundary and malformed values', () => {
  assert.equal(clampNormalized(-50), 0);
  assert.equal(clampNormalized(1540), 1000);
  assert.equal(clampNormalized(423.6), 424);
  assert.equal(clampNormalized(Number.NaN), 0);
  assert.equal(clampNormalized(Number.POSITIVE_INFINITY), 0);
  assert.equal(normalizeHotkey([' Ctrl ', 'SHIFT', 'Delete']), 'ctrl+shift+delete');
});

test('buildSystemPrompt reflects Guide vs Control mode and screen dimensions', () => {
  const guidePrompt = buildSystemPrompt('guide', 1920, 1080);
  assert.match(guidePrompt, /GUIDE MODE/);
  assert.match(guidePrompt, /1920x1080/);
  assert.match(guidePrompt, /NEVER emit click/);

  const controlPrompt = buildSystemPrompt('control', 2560, 1440);
  assert.match(controlPrompt, /CONTROL MODE/);
  assert.match(controlPrompt, /2560x1440/);
  assert.equal(GEMINI_LIVE_TOOL_DECLARATIONS[0].name, 'desktop_action');
});

test('Mouse Escape interrupts active cursor glides at diagonal displacement boundaries', () => {
  const glideWaypoints = [
    { expected: { x: 100, y: 100 }, actual: { x: 105, y: 104 }, shouldAbort: false },
    { expected: { x: 250, y: 200 }, actual: { x: 272, y: 222 }, shouldAbort: false }, // hypot(22,22)=31.1 <= 32
    { expected: { x: 250, y: 200 }, actual: { x: 274, y: 224 }, shouldAbort: true },  // hypot(24,24)=33.9 > 32
    { expected: { x: 600, y: 400 }, actual: { x: 540, y: 400 }, shouldAbort: true },
  ];

  for (const step of glideWaypoints) {
    assert.equal(
      didHumanMoveMouse(step.expected, step.actual, DEFAULT_APP_CONFIG.safety.mouseEscapeThresholdPx),
      step.shouldAbort
    );
  }
});
