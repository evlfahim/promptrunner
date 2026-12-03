import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createPlayer,
  stepPhysics,
  jump,
  setWalk,
  DEFAULT_PHYSICS,
  gapAt,
  groundYAt,
} from '../src/core/player.ts';
import type { Track } from '../src/core/types.ts';

function flatTrack(overrides: Partial<Track> = {}): Track {
  return {
    seed: 'test',
    length: 1000,
    groundY: 0,
    gaps: [],
    entities: [],
    goalX: 900,
    ...overrides,
  };
}

test('player walks forward and stays grounded', () => {
  const track = flatTrack();
  const p = createPlayer(0, 0);
  setWalk(p, DEFAULT_PHYSICS.walkSpeed);
  for (let i = 0; i < 60; i++) stepPhysics(p, track);
  assert.ok(p.x > 100);
  assert.equal(p.y, 0);
  assert.equal(p.onGround, true);
  assert.equal(p.alive, true);
});

test('jump arcs up and returns to ground', () => {
  const track = flatTrack();
  const p = createPlayer(0, 0);
  assert.equal(jump(p, false), true);
  assert.equal(p.onGround, false);
  let maxHeight = 0;
  for (let i = 0; i < 120; i++) {
    stepPhysics(p, track);
    maxHeight = Math.max(maxHeight, -p.y);
    if (p.onGround && i > 5) break;
  }
  assert.ok(maxHeight > 50);
  assert.equal(p.onGround, true);
  assert.equal(p.y, 0);
});

test('high jump reaches higher than normal jump', () => {
  const track = flatTrack();
  const p1 = createPlayer(0, 0);
  const p2 = createPlayer(0, 0);
  jump(p1, false);
  jump(p2, true);
  let h1 = 0;
  let h2 = 0;
  for (let i = 0; i < 120; i++) {
    stepPhysics(p1, track);
    stepPhysics(p2, track);
    h1 = Math.max(h1, -p1.y);
    h2 = Math.max(h2, -p2.y);
  }
  assert.ok(h2 > h1);
});

test('jump while airborne is rejected', () => {
  const p = createPlayer(0, 0);
  jump(p, false);
  assert.equal(jump(p, false), false);
});

test('player falls into a gap and dies', () => {
  const track = flatTrack({ gaps: [{ x: 10, width: 200 }] });
  const p = createPlayer(0, 0);
  setWalk(p, DEFAULT_PHYSICS.walkSpeed);
  let fell = false;
  for (let i = 0; i < 300 && p.alive; i++) {
    const events = stepPhysics(p, track);
    if (events.some((e) => e.type === 'fell')) fell = true;
  }
  assert.equal(p.alive, false);
  assert.equal(fell, true);
});

test('token collection fires event', () => {
  const track = flatTrack({
    entities: [{ id: 't1', kind: 'token', x: 20, y: -10 }],
  });
  const p = createPlayer(0, 0);
  setWalk(p, DEFAULT_PHYSICS.walkSpeed);
  let collected = false;
  for (let i = 0; i < 60 && !collected; i++) {
    const events = stepPhysics(p, track);
    if (events.some((e) => e.type === 'token-collected')) collected = true;
  }
  assert.equal(collected, true);
});

test('bug hit kills player', () => {
  const track = flatTrack({
    entities: [{ id: 'b1', kind: 'bug', x: 30, y: 0 }],
  });
  const p = createPlayer(0, 0);
  setWalk(p, DEFAULT_PHYSICS.walkSpeed);
  let hit = false;
  for (let i = 0; i < 60 && p.alive; i++) {
    const events = stepPhysics(p, track);
    if (events.some((e) => e.type === 'bug-hit')) hit = true;
  }
  assert.equal(p.alive, false);
  assert.equal(hit, true);
});

test('goal entity fires goal event', () => {
  const track = flatTrack({
    goalX: 50,
    entities: [{ id: 'g1', kind: 'goal', x: 50, y: 0 }],
  });
  const p = createPlayer(0, 0);
  setWalk(p, DEFAULT_PHYSICS.walkSpeed);
  let reached = false;
  for (let i = 0; i < 120 && !reached; i++) {
    const events = stepPhysics(p, track);
    if (events.some((e) => e.type === 'goal')) reached = true;
  }
  assert.equal(reached, true);
});

test('gapAt and groundYAt report gaps correctly', () => {
  const track = flatTrack({ gaps: [{ x: 100, width: 50 }] });
  assert.equal(gapAt(track, 120)?.width, 50);
  assert.equal(gapAt(track, 60), null);
  assert.equal(groundYAt(track, 120), null);
  assert.equal(groundYAt(track, 60), 0);
});
