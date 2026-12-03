// Optional LLM planner adapter. DOM-free.
// Calls a local endpoint (e.g. a self-hosted model) with the visible window and
// the raw prompt; on ANY failure (network, timeout, bad JSON, invalid shape)
// it falls back to the rule-based planner, so the game never breaks offline.

import { plan, parsePrompt, planFromWindow } from './planner.ts';
import type { Action, ActionType, VisibleWindow } from './types.ts';

export interface LLMPlannerOptions {
  /** Endpoint URL, e.g. 'http://localhost:8787/plan'. */
  endpoint?: string;
  /** Injectable fetch (defaults to globalThis.fetch). */
  fetchImpl?: typeof fetch;
  /** Abort timeout in ms (default 1500). */
  timeoutMs?: number;
}

const VALID_TYPES: ActionType[] = ['right', 'jump', 'high-jump', 'wait'];

function isValidAction(a: unknown): a is Action {
  if (typeof a !== 'object' || a === null) return false;
  const o = a as Record<string, unknown>;
  return typeof o.type === 'string' && (VALID_TYPES as string[]).includes(o.type)
    && typeof o.count === 'number' && Number.isFinite(o.count) && o.count >= 1;
}

function sanitizeActions(raw: unknown): Action[] | null {
  if (!Array.isArray(raw)) return null;
  const actions: Action[] = [];
  for (const item of raw) {
    if (!isValidAction(item)) return null;
    actions.push({ type: item.type, count: Math.min(10, Math.floor(item.count)) });
  }
  return actions.length > 0 ? actions : null;
}

/**
 * Plan actions via the LLM endpoint, falling back to the rule-based planner.
 * Never throws.
 */
export async function planWithLLM(
  window: VisibleWindow,
  rawPrompt: string,
  opts: LLMPlannerOptions = {},
): Promise<Action[]> {
  const fallback = () => plan(window, rawPrompt);
  const endpoint = opts.endpoint;
  if (!endpoint) return fallback();
  const fetchImpl = opts.fetchImpl ?? (typeof fetch !== 'undefined' ? fetch : undefined);
  if (!fetchImpl) return fallback();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 1500);
  try {
    const res = await fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: rawPrompt, window }),
      signal: controller.signal,
    });
    if (!res.ok) return fallback();
    const data: unknown = await res.json();
    const actions = sanitizeActions((data as { actions?: unknown })?.actions);
    if (!actions) return fallback();
    // Still run window-based adjustment on the LLM's actions so gaps/bugs are
    // never missed even if the model is wrong.
    const command = parsePrompt(rawPrompt);
    const adjusted = planFromWindow(window, { ...command, actions });
    return adjusted;
  } catch {
    return fallback();
  } finally {
    clearTimeout(timer);
  }
}

/** Sync-friendly wrapper: returns a promise; callers may fire-and-forget. */
export function createLLMPlanner(opts: LLMPlannerOptions = {}) {
  return {
    plan: (window: VisibleWindow, rawPrompt: string) => planWithLLM(window, rawPrompt, opts),
  };
}
