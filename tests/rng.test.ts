import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hashSeed, mulberry32, Rng } from '../src/core/rng.ts';

test('hashSeed is deterministic', () => {
  assert.equal(hashSeed('abc'), hashSeed('abc'));
  assert.notEqual(hashSeed('abc'), hashSeed('abd'));
});

test('mulberry32 produces deterministic sequence', () => {
  const a = mulberry32(42);
  const b = mulberry32(42);
  for (let i = 0; i < 100; i++) assert.equal(a(), b());
});

test('Rng is reproducible from string seed', () => {
  const r1 = new Rng('seed-1');
  const r2 = new Rng('seed-1');
  for (let i = 0; i < 50; i++) assert.equal(r1.float(), r2.float());
});

test('Rng.int stays in range', () => {
  const r = new Rng('range');
  for (let i = 0; i < 500; i++) {
    const v = r.int(3, 7);
    assert.ok(v >= 3 && v <= 7);
  }
});

test('Rng.pick returns elements from array', () => {
  const r = new Rng('pick');
  const items = ['a', 'b', 'c'] as const;
  for (let i = 0; i < 50; i++) assert.ok(items.includes(r.pick(items)));
});

test('Rng.chance(0) always false, chance(1) always true', () => {
  const r = new Rng('chance');
  for (let i = 0; i < 50; i++) {
    assert.equal(r.chance(0), false);
    assert.equal(r.chance(1), true);
  }
});
