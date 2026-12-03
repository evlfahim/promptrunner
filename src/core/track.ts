// Procedural track generator. Deterministic per seed. DOM-free.

import { Rng } from './rng.ts';
import type { Track, TrackEntity, Gap } from './types.ts';

export interface TrackOptions {
  /** Total track length in world units (goal sits near the end). */
  length?: number;
  groundY?: number;
}

const DEFAULT_LENGTH = 2400;
const DEFAULT_GROUND_Y = 0;

/**
 * Generate a deterministic track: ground segments separated by gaps,
 * with tokens (collectibles), bugs (hazards) and a goal at the end.
 */
export function generateTrack(seed: string, opts: TrackOptions = {}): Track {
  const length = opts.length ?? DEFAULT_LENGTH;
  const groundY = opts.groundY ?? DEFAULT_GROUND_Y;
  const rng = new Rng(seed);

  const gaps: Gap[] = [];
  const entities: TrackEntity[] = [];

  let x = 0;
  let entityId = 0;

  // Keep a safe flat start zone so the player can begin.
  x = 120;

  while (x < length - 160) {
    // Decide segment length
    const segLen = rng.int(90, 170);
    const segEnd = Math.min(x + segLen, length - 160);

    // Maybe place a gap at the end of this segment
    if (rng.chance(0.45) && segEnd < length - 200) {
      const gapWidth = rng.int(45, 95);
      const gapX = segEnd;
      gaps.push({ x: gapX, width: gapWidth });
      // Entities in the segment body (not in the gap)
      placeEntities(entities, rng, x + 20, gapX - 20, groundY, () => `e${entityId++}`);
      x = gapX + gapWidth;
    } else {
      placeEntities(entities, rng, x + 20, segEnd - 20, groundY, () => `e${entityId++}`);
      x = segEnd;
    }
  }

  // Goal entity near the end
  const goalX = length - 80;
  entities.push({ id: `e${entityId++}`, kind: 'goal', x: goalX, y: groundY });

  // Sort entities by x for stable iteration
  entities.sort((a, b) => a.x - b.x);

  return { seed, length, groundY, gaps, entities, goalX };
}

function placeEntities(
  out: TrackEntity[],
  rng: Rng,
  fromX: number,
  toX: number,
  groundY: number,
  nextId: () => string,
): void {
  if (toX - fromX < 30) return;
  const count = rng.int(0, 2);
  for (let i = 0; i < count; i++) {
    const ex = rng.int(Math.floor(fromX), Math.floor(toX));
    if (rng.chance(0.55)) {
      // Token floating above ground (some high, some low)
      const high = rng.chance(0.4);
      out.push({ id: nextId(), kind: 'token', x: ex, y: groundY - (high ? rng.int(70, 95) : rng.int(28, 45)) });
    } else {
      // Bug on the ground
      out.push({ id: nextId(), kind: 'bug', x: ex, y: groundY });
    }
  }
}
