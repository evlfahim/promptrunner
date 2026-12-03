// Prompt-quality scorer. DOM-free. Grades each typed command on
// specificity / timing / action-match, and aggregates per-run grades.

import type { Grade, PromptCommand, PromptLogEntry, VisibleWindow, Action } from './types.ts';

export interface CommandScore {
  score: number;        // 0..1
  grade: Grade;
  timing: number;       // 0..1
  specificity: number;  // 0..1
  actionMatch: number;  // 0..1
}

/** Distance to the nearest obstacle (gap edge, bug, high token) ahead of the player. */
function nearestObstacleDistance(window: VisibleWindow): number | null {
  const lookEnd = window.playerX + window.lookAhead;
  let best: number | null = null;
  for (const g of window.gaps) {
    if (g.x + g.width > window.playerX && g.x < lookEnd) {
      const d = Math.max(0, g.x - window.playerX);
      if (best === null || d < best) best = d;
    }
  }
  for (const e of window.entities) {
    if (e.x <= window.playerX || e.x >= lookEnd) continue;
    if (e.kind === 'bug' || (e.kind === 'token' && e.y < window.playerY - 55)) {
      const d = e.x - window.playerX;
      if (best === null || d < best) best = d;
    }
  }
  return best;
}

/** Timing: ideal prompt distance to an obstacle is 80–160px. */
function timingScore(window: VisibleWindow): number {
  const d = nearestObstacleDistance(window);
  if (d === null) return 0.8; // nothing ahead — prompt is harmless
  if (d >= 80 && d <= 160) return 1;
  if (d >= 40 && d < 80) return 0.7;
  if (d > 160 && d <= 260) return 0.6;
  if (d < 40) return 0.5;
  return 0.4;
}

/** Action-match: does the planned action list cover what the window demands? */
function actionMatchScore(window: VisibleWindow, planned: Action[]): number {
  const lookEnd = window.playerX + window.lookAhead;
  const gapAhead = window.gaps.some(g => g.x + g.width > window.playerX && g.x < lookEnd);
  const bugAhead = window.entities.some(e => e.kind === 'bug' && e.x > window.playerX && e.x < lookEnd);
  const highToken = window.entities.some(e => e.kind === 'token' && e.y < window.playerY - 55 && e.x > window.playerX && e.x < lookEnd);

  const hasJump = planned.some(a => a.type === 'jump' || a.type === 'high-jump');
  const hasHighJump = planned.some(a => a.type === 'high-jump');
  const hasRight = planned.some(a => a.type === 'right');

  const expectations: boolean[] = [];
  if (gapAhead || bugAhead) expectations.push(hasJump);
  if (highToken) expectations.push(hasHighJump);
  if (expectations.length === 0) {
    // No obstacle: a right action is expected to keep moving.
    return hasRight ? 1 : 0.4;
  }
  return expectations.filter(Boolean).length / expectations.length;
}

export function gradeForScore(score: number): Grade {
  if (score >= 0.85) return 'S';
  if (score >= 0.7) return 'A';
  if (score >= 0.5) return 'B';
  return 'C';
}

/**
 * Grade a single typed command.
 * @param command  parsed command (specificity included)
 * @param window   visible window at the moment of the prompt
 * @param planned  actions after planFromWindow adjustments
 */
export function scoreCommand(
  command: PromptCommand,
  window: VisibleWindow,
  planned: Action[],
): CommandScore {
  const specificity = command.specificity;
  const timing = timingScore(window);
  const actionMatch = actionMatchScore(window, planned);
  const score = Math.max(0, Math.min(1, 0.4 * specificity + 0.3 * timing + 0.3 * actionMatch));
  return { score, grade: gradeForScore(score), timing, specificity, actionMatch };
}

export interface RunScore {
  score: number;   // average command score 0..1
  grade: Grade;
  entries: PromptLogEntry[];
}

/** Aggregate a run's prompt log into a run-level score and grade. */
export function gradeRun(entries: PromptLogEntry[]): RunScore {
  if (entries.length === 0) {
    return { score: 0, grade: 'C', entries: [] };
  }
  const score = entries.reduce((s, e) => s + e.score, 0) / entries.length;
  return { score, grade: gradeForScore(score), entries };
}

/** Build a PromptLogEntry from a scored command. */
export function toLogEntry(raw: string, atStep: number, cs: CommandScore): PromptLogEntry {
  return {
    raw,
    score: cs.score,
    grade: cs.grade,
    timing: cs.timing,
    specificity: cs.specificity,
    actionMatch: cs.actionMatch,
    atStep,
  };
}
