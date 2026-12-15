import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateActionSafety,
  didHumanMoveMouse,
  clampNormalized,
  DEFAULT_APP_CONFIG,
} from '../dist/index.js';

test('Guide Mode blocks physical OS input actions and allows annotations', () => {
  const clickDecision = evaluateActionSafety(
    { type: 'click', x: 500, y: 500, label: 'Click Compose' },
    'guide',
    DEFAULT_APP_CONFIG.safety
  );
  assert.equal(clickDecision.level, 'blocked');
  assert.equal(clickDecision.category, 'control_disabled');

  const annotateDecision = evaluateActionSafety(
    {
      type: 'annotate',
      overlays: [{ id: '1', kind: 'ripple', at: { x: 500, y: 500 } }],
    },
    'guide',
    DEFAULT_APP_CONFIG.safety
  );
  assert.equal(annotateDecision.level, 'safe');
});

test('Control Mode flags destructive commands, payments, outbound messages, and risky hotkeys', () => {
  const rmCheck = evaluateActionSafety(
    { type: 'type', text: 'rm -rf ./important-folder', label: 'Run terminal command' },
    'control',
    DEFAULT_APP_CONFIG.safety
  );
  assert.equal(rmCheck.level, 'review');
  assert.equal(rmCheck.category, 'delete');

  const sendCheck = evaluateActionSafety(
    { type: 'click', x: 820, y: 900, label: 'Click Send email button' },
    'control',
    DEFAULT_APP_CONFIG.safety
  );
  assert.equal(sendCheck.level, 'review');
  assert.equal(sendCheck.category, 'send');

  const hotkeyCheck = evaluateActionSafety(
    { type: 'hotkey', keys: ['Shift', 'Delete'] },
    'control',
    DEFAULT_APP_CONFIG.safety
  );
  assert.equal(hotkeyCheck.level, 'review');

  const safeClick = evaluateActionSafety(
    { type: 'click', x: 120, y: 240, label: 'Open Layers panel' },
    'control',
    DEFAULT_APP_CONFIG.safety
  );
  assert.equal(safeClick.level, 'safe');
});

test('Mouse Escape detects physical user mouse displacement above threshold', () => {
  assert.equal(didHumanMoveMouse({ x: 500, y: 500 }, { x: 510, y: 505 }, 32), false);
  assert.equal(didHumanMoveMouse({ x: 500, y: 500 }, { x: 540, y: 500 }, 32), true);
  assert.equal(didHumanMoveMouse(null, { x: 540, y: 500 }, 32), false);
});

test('clampNormalized constrains values to 0..1000', () => {
  assert.equal(clampNormalized(-50), 0);
  assert.equal(clampNormalized(1540), 1000);
  assert.equal(clampNormalized(423.6), 424);
  assert.equal(clampNormalized(Number.NaN), 0);
});
