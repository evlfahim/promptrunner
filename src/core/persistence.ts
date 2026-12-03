// Run-history persistence. DOM-free: storage is injected (localStorage in the
// browser, an in-memory shim in tests).

import type { RunRecord } from './types.ts';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const HISTORY_KEY = 'prompt-runner:history';

function isValidRecord(r: unknown): r is RunRecord {
  if (typeof r !== 'object' || r === null) return false;
  const o = r as Record<string, unknown>;
  return typeof o.id === 'string' && typeof o.seed === 'string'
    && (o.status === 'dead' || o.status === 'won')
    && typeof o.score === 'number' && typeof o.grade === 'string'
    && Array.isArray(o.prompts) && typeof o.tokensCollected === 'number'
    && typeof o.distance === 'number' && typeof o.steps === 'number'
    && typeof o.createdAt === 'number';
}

export function loadHistory(storage: StorageLike, key: string = HISTORY_KEY, max = 20): RunRecord[] {
  try {
    const raw = storage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidRecord).slice(0, max);
  } catch {
    return [];
  }
}

export function saveHistory(storage: StorageLike, records: RunRecord[], key: string = HISTORY_KEY, max = 20): void {
  try {
    storage.setItem(key, JSON.stringify(records.slice(0, max)));
  } catch {
    // storage full / unavailable — history is best-effort
  }
}

export function clearHistory(storage: StorageLike, key: string = HISTORY_KEY): void {
  try { storage.removeItem(key); } catch { /* ignore */ }
}
