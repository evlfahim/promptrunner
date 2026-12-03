import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planWithLLM, createLLMPlanner } from '../src/core/llm.ts';
import { plan } from '../src/core/planner.ts';
import type { VisibleWindow } from '../src/core/types.ts';

function windowAt(x: number, opts: Partial<VisibleWindow> = {}): VisibleWindow {
  return { playerX: x, playerY: 0, lookAhead: 200, entities: [], gaps: [], goalX: x + 1000, ...opts };
}

test('falls back to rule-based planner when no endpoint given', async () => {
  const w = windowAt(100);
  const actions = await planWithLLM(w, '3 right, jump');
  assert.deepEqual(actions, plan(w, '3 right, jump'));
});

test('falls back when fetch rejects', async () => {
  const w = windowAt(100);
  const fetchImpl = async () => { throw new Error('network down'); };
  const actions = await planWithLLM(w, 'jump', { endpoint: 'http://x/plan', fetchImpl: fetchImpl as typeof fetch });
  assert.deepEqual(actions, plan(w, 'jump'));
});

test('falls back on non-OK response', async () => {
  const w = windowAt(100);
  const fetchImpl = async () => new Response('nope', { status: 500 });
  const actions = await planWithLLM(w, 'jump', { endpoint: 'http://x/plan', fetchImpl: fetchImpl as typeof fetch });
  assert.deepEqual(actions, plan(w, 'jump'));
});

test('falls back on invalid JSON shape', async () => {
  const w = windowAt(100);
  const fetchImpl = async () => new Response(JSON.stringify({ nope: true }), { status: 200 });
  const actions = await planWithLLM(w, 'jump', { endpoint: 'http://x/plan', fetchImpl: fetchImpl as typeof fetch });
  assert.deepEqual(actions, plan(w, 'jump'));
});

test('uses LLM actions when valid, still window-adjusted', async () => {
  const w = windowAt(100, { gaps: [{ x: 150, width: 40 }] });
  const fetchImpl = async () => new Response(JSON.stringify({ actions: [{ type: 'right', count: 2 }] }), { status: 200 });
  const actions = await planWithLLM(w, '2 right', { endpoint: 'http://x/plan', fetchImpl: fetchImpl as typeof fetch });
  // gap ahead -> jump inserted by window adjustment
  assert.ok(actions.some(a => a.type === 'jump' || a.type === 'high-jump'));
  assert.ok(actions.some(a => a.type === 'right' && a.count === 2));
});

test('rejects invalid action entries and falls back', async () => {
  const w = windowAt(100);
  const fetchImpl = async () => new Response(JSON.stringify({ actions: [{ type: 'fly', count: 1 }] }), { status: 200 });
  const actions = await planWithLLM(w, 'jump', { endpoint: 'http://x/plan', fetchImpl: fetchImpl as typeof fetch });
  assert.deepEqual(actions, plan(w, 'jump'));
});

test('createLLMPlanner returns a planner object', async () => {
  const p = createLLMPlanner({});
  const actions = await p.plan(windowAt(100), 'jump');
  assert.ok(Array.isArray(actions));
});
