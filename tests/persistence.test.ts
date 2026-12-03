import test from 'node:test';
import assert from 'node:assert/strict';
import { loadHistory, saveHistory, clearHistory, HISTORY_KEY, type StorageLike } from '../src/core/persistence.ts';
import type { RunRecord } from '../src/core/types.ts';

function fakeStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: k => (data.has(k) ? data.get(k)! : null),
    setItem: (k, v) => { data.set(k, v); },
    removeItem: k => { data.delete(k); },
  };
}

function record(id: string): RunRecord {
  return { id, seed: 's', status: 'won', score: 0.9, grade: 'S', prompts: [], tokensCollected: 1, distance: 100, steps: 10, createdAt: 1 };
}

test('save/load round-trip', () => {
  const s = fakeStorage();
  saveHistory(s, [record('a'), record('b')]);
  const loaded = loadHistory(s);
  assert.equal(loaded.length, 2);
  assert.equal(loaded[0]?.id, 'a');
});

test('load returns [] on missing/corrupt data', () => {
  const s = fakeStorage();
  assert.deepEqual(loadHistory(s), []);
  s.setItem(HISTORY_KEY, 'not json');
  assert.deepEqual(loadHistory(s), []);
  s.setItem(HISTORY_KEY, '{"x":1}');
  assert.deepEqual(loadHistory(s), []);
});

test('load filters invalid records and caps length', () => {
  const s = fakeStorage();
  s.setItem(HISTORY_KEY, JSON.stringify([record('a'), { bogus: true }, record('b'), record('c')]));
  const loaded = loadHistory(s, HISTORY_KEY, 2);
  assert.equal(loaded.length, 2);
  assert.deepEqual(loaded.map(r => r.id), ['a', 'b']);
});

test('clearHistory removes the key', () => {
  const s = fakeStorage();
  saveHistory(s, [record('a')]);
  clearHistory(s);
  assert.equal(s.data.has(HISTORY_KEY), false);
});

test('Game persists history to injected storage', async () => {
  const { Game } = await import('../src/core/game.ts');
  const s = fakeStorage();
  const g = new Game({ seed: 'persist-test', storage: s });
  g.start();
  // force a quick finish: run until dead/won with a simple prompt
  for (let i = 0; i < 2000 && g.state.status === 'playing'; i++) {
    if (i % 30 === 0) g.submitPrompt('3 right');
    g.step();
  }
  const loaded = loadHistory(s);
  assert.ok(loaded.length >= 1);
  assert.equal(loaded[0]?.seed, 'persist-test');
});
