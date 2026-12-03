// Rule-based planner. DOM-free. Parses typed prompts into actions using
// only the visible-window context (never the full track).

import type { Action, ActionType, PromptCommand, VisibleWindow } from './types.ts';

const VERB_MAP: Record<string, ActionType> = {
  right: 'right',
  move: 'right',
  go: 'right',
  walk: 'right',
  jump: 'jump',
  'high-jump': 'high-jump',
  'high jump': 'high-jump',
  'big jump': 'high-jump',
  wait: 'wait',
  stop: 'wait',
};

/**
 * Parse a natural-language prompt into a PromptCommand.
 * Supports: "3 right", "jump high", "2 right, jump", "right right jump".
 * Specificity: 0..1 — rewards explicit verbs and numeric counts.
 */
export function parsePrompt(raw: string): PromptCommand {
  const text = raw.trim().toLowerCase();
  const actions: Action[] = [];
  if (!text) return { raw, actions, specificity: 0 };

  // Split on commas / 'and' / semicolons into segments
  const segments = text.split(/[,;]|\band\b/).map(s => s.trim()).filter(Boolean);

  for (const seg of segments) {
    const tokens = seg.split(/\s+/).filter(Boolean);
    let count = 1;
    if (tokens[0] && /^\d+$/.test(tokens[0])) {
      count = Math.max(1, parseInt(tokens.shift() as string, 10));
    }
    let i = 0;
    let first = true;
    while (i < tokens.length) {
      const t = tokens[i] as string;
      // "high jump" / "big jump" as a unit
      if ((t === 'high' || t === 'big') && tokens[i + 1] === 'jump') {
        actions.push({ type: 'high-jump', count: first ? count : 1 });
        first = false;
        i += 2;
        continue;
      }
      if (t === 'jump') {
        let j = i + 1;
        let high = false;
        while (j < tokens.length && (tokens[j] === 'high' || tokens[j] === 'big')) {
          high = true;
          j++;
        }
        actions.push({ type: high ? 'high-jump' : 'jump', count: first ? count : 1 });
        first = false;
        i = j;
        continue;
      }
      const mapped = VERB_MAP[t];
      if (mapped) {
        actions.push({ type: mapped, count: first ? count : 1 });
        first = false;
        i++;
        continue;
      }
      // stray modifier or unknown token: skip
      i++;
    }
  }

  // Merge consecutive actions of the same type (e.g. "right right" -> right x2)
  const merged: Action[] = [];
  for (const a of actions) {
    const last = merged[merged.length - 1];
    if (last && last.type === a.type) last.count += a.count;
    else merged.push({ ...a });
  }

  // Specificity: explicit verbs + numeric counts
  const explicitVerbs = merged.length;
  const numeric = (text.match(/\d+/g) || []).length;
  const specificity = Math.min(1, 0.35 * explicitVerbs + 0.15 * numeric);

  return { raw, actions: merged, specificity };
}

/**
 * Plan actions from a prompt, adjusted using only the visible window.
 * - If a gap is ahead within the look-ahead and no jump is planned, insert one.
 * - If a high token is visible and a plain jump is planned, upgrade to high-jump.
 * - If a bug is visible and no jump is planned, insert a jump.
 */
export function planFromWindow(window: VisibleWindow, command: PromptCommand): Action[] {
  const actions: Action[] = command.actions.map(a => ({ ...a }));
  const lookEnd = window.playerX + window.lookAhead;

  const gapAhead = window.gaps.find(g => g.x + g.width > window.playerX && g.x < lookEnd);
  const bugAhead = window.entities.find(e => e.kind === 'bug' && e.x > window.playerX && e.x < lookEnd);
  const highToken = window.entities.find(e => e.kind === 'token' && e.y < window.playerY - 55 && e.x > window.playerX && e.x < lookEnd);

  const hasJump = actions.some(a => a.type === 'jump' || a.type === 'high-jump');

  if ((gapAhead || bugAhead) && !hasJump) {
    actions.push({ type: 'jump', count: 1 });
  }

  if (highToken) {
    const jumpIdx = actions.findIndex(a => a.type === 'jump' || a.type === 'high-jump');
    const jumpAction = jumpIdx >= 0 ? actions[jumpIdx] : undefined;
    if (jumpAction && jumpAction.type === 'jump') {
      actions[jumpIdx] = { type: 'high-jump', count: jumpAction.count };
    } else if (jumpIdx < 0) {
      actions.push({ type: 'high-jump', count: 1 });
    }
  }

  return actions;
}

/** Convenience: parse + plan in one call. */
export function plan(window: VisibleWindow, rawPrompt: string): Action[] {
  return planFromWindow(window, parsePrompt(rawPrompt));
}
