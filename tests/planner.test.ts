import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePrompt, planFromWindow, plan } from '../src/core/planner.ts';
import type { VisibleWindow } from '../src/core/types.ts';

function windowAt(x: number, opts: Partial<VisibleWindow> = {}): VisibleWindow {
  return {
    playerX: x,
    playerY: 0,
    lookAhead: 200,
    entities: [],
    gaps: [],
    goalX: x + 1000,
    ...opts,
  };
}

test('parses "3 right, jump high"', () => {
  const cmd = parsePrompt('3 right, jump high');
  assert.deepEqual(cmd.actions, [
    { type: 'right', count: 3 },
    { type: 'high-jump', count: 1 },
  ]);
  assert.ok(cmd.specificity > 0);
});

test('parses "2 right and jump"', () => {
  const cmd = parsePrompt('2 right and jump');
  assert.deepEqual(cmd.actions, [
    { type: 'right', count: 2 },
    { type: 'jump', count: 1 },
  ]);
});

test('parses plain "jump"', () => {
  const cmd = parsePrompt('jump');
  assert.deepEqual(cmd.actions, [{ type: 'jump', count: 1 }]);
});

test('parses "right right"', () => {
  const cmd = parsePrompt('right right');
  // single segment, first word matched, rest ignored
  assert.equal(cmd.actions.length, 1);
  assert.equal(cmd.actions[0]?.type, 'right');
});

test('empty prompt yields no actions and zero specificity', () => {
  const cmd = parsePrompt('   ');
  assert.deepEqual(cmd.actions, []);
  assert.equal(cmd.specificity, 0);
});

test('numeric count increases specificity', () => {
  const vague = parsePrompt('jump');
  const specific = parsePrompt('2 jump');
  assert.ok(specific.specificity > vague.specificity);
});

test('planFromWindow inserts jump when gap ahead and none planned', () => {
  const w = windowAt(100, { gaps: [{ x: 150, width: 60 }] });
  const actions = planFromWindow(w, parsePrompt('2 right'));
  assert.ok(actions.some(a => a.type === 'jump'));
});

test('planFromWindow upgrades jump to high-jump for high token', () => {
  const w = windowAt(100, {
    entities: [{ id: 't1', kind: 'token', x: 160, y: -80 }],
  });
  const actions = planFromWindow(w, parsePrompt('jump'));
  assert.ok(actions.some(a => a.type === 'high-jump'));
});

test('planFromWindow inserts jump for bug ahead', () => {
  const w = windowAt(100, {
    entities: [{ id: 'b1', kind: 'bug', x: 160, y: 0 }],
  });
  const actions = planFromWindow(w, parsePrompt('2 right'));
  assert.ok(actions.some(a => a.type === 'jump'));
});

test('plan convenience wrapper parses and plans', () => {
  const w = windowAt(100, { gaps: [{ x: 150, width: 60 }] });
  const actions = plan(w, '3 right');
  assert.ok(actions.some(a => a.type === 'right' && a.count === 3));
  assert.ok(actions.some(a => a.type === 'jump'));
});

test('parses repeated verbs in one segment ("right right jump")', () => {
  const cmd = parsePrompt('right right jump');
  assert.deepEqual(cmd.actions, [
    { type: 'right', count: 2 },
    { type: 'jump', count: 1 },
  ]);
});

test('parses "jump high high" as high-jump', () => {
  const cmd = parsePrompt('jump high high');
  assert.deepEqual(cmd.actions, [{ type: 'high-jump', count: 1 }]);
});

test('count applies to first verb only ("3 right right")', () => {
  const cmd = parsePrompt('3 right right');
  assert.deepEqual(cmd.actions, [{ type: 'right', count: 4 }]);
});
