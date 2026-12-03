import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/core/game.ts';

test('keyboardAction enqueues a single action', () => {
  const g = new Game({ seed: 'kb' });
  g.start();
  g.keyboardAction('jump');
  assert.equal(g.pendingActions, 1);
});

test('keyboardAction ignored when not playing', () => {
  const g = new Game({ seed: 'kb' });
  g.keyboardAction('right');
  assert.equal(g.pendingActions, 0);
});

test('keyboardAction right advances player', () => {
  const g = new Game({ seed: 'kb' });
  g.start();
  const x0 = g.state.player.x;
  g.keyboardAction('right');
  for (let i = 0; i < 30; i++) g.step();
  assert.ok(g.state.player.x > x0);
});
