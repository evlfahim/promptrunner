import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePrompt, planFromWindow } from '../src/core/planner.ts';
import { scoreCommand, gradeRun, gradeForScore, toLogEntry } from '../src/core/score.ts';
import type { VisibleWindow } from '../src/core/types.ts';

function windowWith(overrides: Partial<VisibleWindow> = {}): VisibleWindow {
  return {
    playerX: 100,
    playerY: 400,
    lookAhead: 200,
    entities: [],
    gaps: [],
    goalX: 2000,
    ...overrides,
  };
}

test('gradeForScore thresholds', () => {
  assert.equal(gradeForScore(0.9), 'S');
  assert.equal(gradeForScore(0.7), 'A');
  assert.equal(gradeForScore(0.5), 'B');
  assert.equal(gradeForScore(0.2), 'C');
});

test('specific, well-timed command scores high', () => {
  const w = windowWith({ gaps: [{ x: 180, width: 60 }] });
  const cmd = parsePrompt('3 right, jump');
  const planned = planFromWindow(w, cmd);
  const cs = scoreCommand(cmd, w, planned);
  assert.ok(cs.score > 0.6, `score ${cs.score}`);
  assert.ok(cs.specificity > 0.5);
  assert.ok(cs.actionMatch >= 0.5);
});

test('vague prompt scores lower than specific one', () => {
  const w = windowWith({ gaps: [{ x: 180, width: 60 }] });
  const vague = parsePrompt('go');
  const specific = parsePrompt('2 right, jump');
  const csV = scoreCommand(vague, w, planFromWindow(w, vague));
  const csS = scoreCommand(specific, w, planFromWindow(w, specific));
  assert.ok(csS.score > csV.score);
});

test('timing: obstacle too close scores lower than ideal distance', () => {
  const close = windowWith({ gaps: [{ x: 110, width: 40 }] });
  const ideal = windowWith({ gaps: [{ x: 220, width: 40 }] });
  const cmd = parsePrompt('jump');
  const csClose = scoreCommand(cmd, close, planFromWindow(close, cmd));
  const csIdeal = scoreCommand(cmd, ideal, planFromWindow(ideal, cmd));
  assert.ok(csIdeal.timing > csClose.timing);
});

test('action-match: missing jump for bug scores lower', () => {
  const w = windowWith({ entities: [{ id: 'b1', kind: 'bug', x: 150, y: 400 }] });
  const cmd = parsePrompt('3 right');
  const planned = planFromWindow(w, cmd); // planner inserts jump
  const cs = scoreCommand(cmd, w, planned);
  assert.ok(cs.actionMatch >= 0.5);
  // Without planner adjustment, match should be lower
  const csRaw = scoreCommand(cmd, w, cmd.actions);
  assert.ok(csRaw.actionMatch < cs.actionMatch);
});

test('gradeRun aggregates and grades', () => {
  const w = windowWith({ gaps: [{ x: 180, width: 60 }] });
  const cmd = parsePrompt('2 right, jump');
  const cs = scoreCommand(cmd, w, planFromWindow(w, cmd));
  const entry = toLogEntry('2 right, jump', 1, cs);
  const run = gradeRun([entry, entry]);
  assert.ok(run.score > 0.5);
  assert.ok(['S', 'A', 'B'].includes(run.grade));
});

test('gradeRun with no entries returns C', () => {
  const run = gradeRun([]);
  assert.equal(run.score, 0);
  assert.equal(run.grade, 'C');
});

test('toLogEntry carries all fields', () => {
  const w = windowWith({});
  const cmd = parsePrompt('jump');
  const cs = scoreCommand(cmd, w, planFromWindow(w, cmd));
  const e = toLogEntry('jump', 7, cs);
  assert.equal(e.raw, 'jump');
  assert.equal(e.atStep, 7);
  assert.equal(e.grade, cs.grade);
  assert.equal(e.specificity, cs.specificity);
});
