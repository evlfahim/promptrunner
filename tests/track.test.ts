import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateTrack } from '../src/core/track.ts';

test('same seed produces identical tracks', () => {
  const a = generateTrack('seed-alpha');
  const b = generateTrack('seed-alpha');
  assert.deepEqual(a, b);
});

test('different seeds produce different tracks', () => {
  const a = generateTrack('seed-alpha');
  const b = generateTrack('seed-beta');
  assert.notDeepEqual(a.gaps, b.gaps);
});

test('track has goal, gaps and entities within bounds', () => {
  const t = generateTrack('bounds-check');
  assert.equal(t.goalX, t.length - 80);
  const goal = t.entities.find((e) => e.kind === 'goal');
  assert.ok(goal);
  assert.equal(goal.x, t.goalX);
  for (const g of t.gaps) {
    assert.ok(g.x > 0 && g.x + g.width < t.length);
  }
  for (const e of t.entities) {
    assert.ok(e.x >= 0 && e.x <= t.length);
    assert.ok(e.x < t.goalX || e.kind === 'goal');
  }
});

test('entities are sorted by x', () => {
  const t = generateTrack('sort-check');
  for (let i = 1; i < t.entities.length; i++) {
    assert.ok(t.entities[i]!.x >= t.entities[i - 1]!.x);
  }
});

test('gaps do not overlap', () => {
  const t = generateTrack('overlap-check');
  const sorted = [...t.gaps].sort((a, b) => a.x - b.x);
  for (let i = 1; i < sorted.length; i++) {
    assert.ok(sorted[i]!.x >= sorted[i - 1]!.x + sorted[i - 1]!.width);
  }
});
