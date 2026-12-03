import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/core/game.ts';

test('game starts in menu and transitions to playing', () => {
  const g = new Game({ seed: 'test-seed' });
  assert.equal(g.state.status, 'menu');
  g.start();
  assert.equal(g.state.status, 'playing');
});

test('submitPrompt returns a scored entry and enqueues actions', () => {
  const g = new Game({ seed: 'test-seed' });
  g.start();
  const entry = g.submitPrompt('3 right, jump');
  assert.ok(entry);
  assert.ok(entry.score >= 0 && entry.score <= 1);
  assert.equal(g.state.prompts.length, 1);
});

test('full run to win: scripted prompts reach the goal', () => {
  const g = new Game({ seed: 'win-seed' });
  g.start();
  let guard = 0;
  while (g.state.status === 'playing' && guard++ < 5000) {
    // Submit a prompt whenever the queue is empty
    if (g.pendingActions === 0) g.submitPrompt('2 right, jump');
    g.step();
  }
  assert.equal(g.state.status, 'won');
  assert.equal(g.historyList.length, 1);
  assert.equal(g.historyList[0]?.status, 'won');
});

test('full run to lose: bug hit ends the run', () => {
  const g = new Game({ seed: 'lose-seed' });
  g.start();
  let guard = 0;
  while (g.state.status === 'playing' && guard++ < 5000) {
    g.step();
  }
  assert.equal(g.state.status, 'dead');
  assert.equal(g.historyList.length, 1);
});

test('history records runs and is capped', () => {
  const g = new Game({ seed: 'hist-seed', maxHistory: 3 });
  for (let i = 0; i < 5; i++) {
    g.start(`hist-${i}`);
    let guard = 0;
    while (g.state.status === 'playing' && guard++ < 5000) g.step();
  }
  assert.ok(g.historyList.length <= 3);
});

test('replay starts a fresh run with the same seed', () => {
  const g = new Game({ seed: 'replay-seed' });
  g.start();
  let guard = 0;
  while (g.state.status === 'playing' && guard++ < 5000) g.step();
  const seed = g.state.seed;
  g.replay(seed);
  assert.equal(g.state.status, 'playing');
  assert.equal(g.state.seed, seed);
  assert.equal(g.state.step, 0);
});

test('seeded runs are deterministic: same seed, same outcome', () => {
  const run = () => {
    const g = new Game({ seed: 'det-seed' });
    g.start();
    let guard = 0;
    while (g.state.status === 'playing' && guard++ < 5000) g.step();
    return { status: g.state.status, steps: g.state.step, tokens: g.state.tokensCollected };
  };
  const a = run();
  const b = run();
  assert.deepEqual(a, b);
});
